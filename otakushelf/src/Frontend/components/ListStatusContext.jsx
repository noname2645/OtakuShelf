import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import api from '../api.js';
import { useAuth } from './AuthContext.jsx';

const ListStatusContext = createContext();

export const useListStatus = () => {
  const context = useContext(ListStatusContext);
  if (!context) throw new Error('useListStatus must be used within ListStatusProvider');
  return context;
};

// LocalStorage key for the global status map
const STORAGE_KEY = 'list_status_map';
const OWNER_KEY = 'list_status_map_owner';
const EMPTY_STATUS_MAP = {};

// Statuses we track globally
const CATEGORIES = ['watching', 'completed', 'planned', 'dropped'];

// Normalize a title for fuzzy matching (lowercase, trimmed, spaces collapsed)
const normalizeTitle = (title) =>
  String(title || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

// Extract a plain string title from an anime object (normalized shape or plain string)
const getTitle = (anime) => {
  if (!anime) return '';
  if (typeof anime.title === 'string') return anime.title;
  return anime.title?.english || anime.title?.romaji || anime.title?.native || '';
};

export const ListStatusProvider = ({ children }) => {
  const { user, loading } = useAuth();
  const userId = user ? String(user.id || user._id || '') : '';

  // Global map with namespaced keys so one anime can match by id, malId, or title:
  //   `id:<animeId>`  -> status
  //   `mal:<malId>`   -> status
  //   `title:<title>` -> status
  const [cache, setCache] = useState(() => {
    try {
      const owner = localStorage.getItem(OWNER_KEY);
      const saved = localStorage.getItem(STORAGE_KEY);
      if (owner && saved) {
        const parsed = JSON.parse(saved) || {};
        // Migrate old plain `animeId -> status` keys to the namespaced format
        const migrated = {};
        Object.entries(parsed).forEach(([k, v]) => {
          if (k.startsWith('id:') || k.startsWith('mal:') || k.startsWith('title:')) {
            migrated[k] = v;
          } else {
            migrated[`id:${k}`] = v;
          }
        });
        return { owner, statuses: migrated };
      }
    } catch { /* ignore */ }
    return { owner: '', statuses: EMPTY_STATUS_MAP };
  });

  const statusMap = userId && userId === cache.owner ? cache.statuses : EMPTY_STATUS_MAP;

  useEffect(() => {
    if (loading) return;
    try {
      if (userId && userId === cache.owner) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cache.statuses));
        localStorage.setItem(OWNER_KEY, userId);
      } else {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(OWNER_KEY);
      }
    } catch { /* storage is optional */ }
  }, [cache, loading, userId]);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();

    (async () => {
      try {
        const res = await api.get(`/api/list/${userId}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const list = res.data.data;
        const next = {};
        CATEGORIES.forEach(cat => {
          (list?.[cat] || []).forEach(item => {
            if (item.animeId) next[`id:${String(item.animeId)}`] = cat;
            if (item.malId) next[`mal:${String(item.malId)}`] = cat;
            if (item.title) next[`title:${normalizeTitle(item.title)}`] = cat;
          });
        });
        setCache(previous => ({
          owner: userId,
          statuses: { ...(previous.owner === userId ? previous.statuses : {}), ...next },
        }));
      } catch (err) {
        if (!controller.signal.aborted) console.log('List sync failed (using cached statuses):', err?.message);
      }
    })();

    return () => controller.abort();
  }, [userId]);

  // Get the status for an anime. Accepts either an anime object (preferred) or a
  // raw id. Checks in order: id -> malId -> title. Returns null if not in any list.
  const getStatus = useCallback((anime) => {
    if (!anime) return null;

    if (typeof anime === 'string' || typeof anime === 'number') {
      return statusMap[`id:${String(anime)}`] || null;
    }

    const id = anime.id ?? anime.animeId;
    if (id) {
      const s = statusMap[`id:${String(id)}`];
      if (s) return s;
    }

    const mal = anime.idMal ?? anime.malId;
    if (mal) {
      const s = statusMap[`mal:${String(mal)}`];
      if (s) return s;
    }

    const title = getTitle(anime);
    if (title) {
      const s = statusMap[`title:${normalizeTitle(title)}`];
      if (s) return s;
    }

    return null;
  }, [statusMap]);

  // Set the status for an anime (pass null to remove it from lists).
  // Accepts either an anime object (preferred) or a raw id.
  const setStatus = useCallback((anime, status) => {
    if (!anime || !userId) return;

    // Collect every key that identifies this anime so we can clear them all on removal
    let keys = [];
    if (typeof anime === 'string' || typeof anime === 'number') {
      keys = [`id:${String(anime)}`];
    } else {
      const id = anime.id ?? anime.animeId;
      const mal = anime.idMal ?? anime.malId;
      const title = getTitle(anime);
      if (id) keys.push(`id:${String(id)}`);
      if (mal) keys.push(`mal:${String(mal)}`);
      if (title) keys.push(`title:${normalizeTitle(title)}`);
    }

    setCache(previous => {
      const next = previous.owner === userId ? { ...previous.statuses } : {};
      if (status) {
        // Only write the primary id key; the backend refresh fills in the rest
        const primary = keys.find(k => k.startsWith('id:')) || keys[0];
        if (primary) next[primary] = status;
        // Remove any conflicting mal/title keys that might have held a different status
        keys.forEach(k => { if (k !== primary) delete next[k]; });
      } else {
        keys.forEach(k => delete next[k]);
      }
      return { owner: userId, statuses: next };
    });
  }, [userId]);

  const value = useMemo(() => ({
    statusMap,
    getStatus,
    setStatus,
  }), [statusMap, getStatus, setStatus]);

  return (
    <ListStatusContext.Provider value={value}>
      {children}
    </ListStatusContext.Provider>
  );
};
