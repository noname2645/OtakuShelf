import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import api from '../api.js';
import { useListStatus } from './ListStatusContext.jsx';
import { animeUrl, animeSlug } from '../utils/slug.js';

// Import CSS matching the new premium card design rules
import "../Stylesheets/home.css"; 

// ─── Shared singleton resize tracker ──────────────────────────────────────────
const resizeCallbacks = new Set();
let sharedIsMobile = window.innerWidth <= 768;

const handleGlobalResize = () => {
    const mobile = window.innerWidth <= 768;
    if (mobile !== sharedIsMobile) {
        sharedIsMobile = mobile;
        resizeCallbacks.forEach(cb => cb(mobile));
    }
};
window.addEventListener('resize', handleGlobalResize, { passive: true });
// ──────────────────────────────────────────────────────────────────────────────

const AnimeCardUI = React.memo(({ anime, onClick, index = 0, isDragging = false, isGrid = false, customWidth, customHeight }) => {
    const [isMobile, setIsMobile] = useState(sharedIsMobile);
    const [isFavorite, setIsFavorite] = useState(false);
    const { getStatus, setStatus } = useListStatus();
    const userListStatus = getStatus(anime);

    useEffect(() => {
        const cb = (mobile) => setIsMobile(mobile);
        resizeCallbacks.add(cb);
        
        // Load initial favorite state from localStorage
        if (anime?.id) {
            setIsFavorite(localStorage.getItem(`favorite_${anime.id}`) === 'true');
        }

        return () => resizeCallbacks.delete(cb);
    }, [anime?.id]);

    const handleClick = useCallback((e) => {
        if (isDragging) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        if (onClick) onClick(anime);
    }, [anime, onClick, isDragging]);

    // Handle Favorite Toggle
    const handleFavorite = useCallback(async (e) => {
        e.stopPropagation();
        if (!anime?.id) return;
        const nextState = !isFavorite;
        setIsFavorite(nextState);
        localStorage.setItem(`favorite_${anime.id}`, String(nextState));

        try {
            const userStr = localStorage.getItem('user');
            if (userStr) {
                const user = JSON.parse(userStr);
                // AuthContext stores user as { id } not { _id }, so check both
                const userId = user?._id || user?.id;
                if (userId) {
                    await api.post(`/api/list/favorite/${userId}`, {
                        animeId: anime.id,
                        isFavorite: nextState,
                        animeData: anime
                    });
                } else {
                    console.warn('Favorite: no user ID found in localStorage', user);
                }
            }
        } catch (err) {
            console.error("Failed to sync favorite with backend", err);
        }
    }, [anime, isFavorite]);

    // Handle List Status
    const addToList = useCallback(async (status, e) => {
        e.stopPropagation();
        if (!anime?.id) return;

        const userStr = localStorage.getItem('user');
        if (!userStr) {
            alert("Please log in to add anime to your list");
            return;
        }

        const nextStatus = userListStatus === status ? null : status;
        setStatus(anime, nextStatus);

        if (!nextStatus) return;

        try {
            const user = JSON.parse(userStr);
            const userId = user?._id || user?.id;
            if (userId) {
                await api.post(`/api/list/${userId}`, {
                    category: status,
                    anime: {
                        animeId: anime.id?.toString() || '',
                        title: typeof anime.title === 'object'
                            ? (anime.title.english || anime.title.romaji || '')
                            : (anime.title || ''),
                        malId: anime.idMal?.toString() || '',
                        image: anime.coverImage?.extraLarge || anime.coverImage?.large || '',
                        totalEpisodes: anime.episodes || 0,
                        genres: Array.isArray(anime.genres) ? anime.genres : [],
                        userRating: 0,
                    }
                });
            }
        } catch (err) {
            console.error("Failed to sync list status", err);
        }
    }, [anime, userListStatus, setStatus]);

    // Handle Trailer Click
    const handleTrailer = useCallback((e) => {
        e.stopPropagation();
        if (onClick) onClick(anime);
    }, [anime, onClick]);

    const [shareToast, setShareToast] = useState(null);

    const copyWithFallback = useCallback(async (text) => {
        // 1. Modern clipboard API (requires HTTPS + user gesture)
        if (navigator.clipboard?.writeText) {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch {}
        }
        // 2. Legacy execCommand fallback — works on insecure contexts & older browsers
        try {
            const ta = document.createElement("textarea");
            ta.value = text;
            ta.setAttribute("readonly", "");
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand("copy");
            document.body.removeChild(ta);
            return ok;
        } catch {
            return false;
        }
    }, []);

    const handleShare = useCallback(async (e) => {
        e.stopPropagation();
        const displayTitle = typeof anime?.title === 'object'
            ? (anime.title.english || anime.title.romaji || "Anime")
            : (anime?.title || "Anime");
        const shareUrl = anime?.id ? `${window.location.origin}${animeUrl(anime.id, anime.title)}` : window.location.href;
        const shareData = { title: displayTitle, text: `Check out ${displayTitle} on AnimeRegistry!`, url: shareUrl };

        // 1. Try native share sheet (mobile / supported desktop)
        if (navigator.share && ( !navigator.canShare || navigator.canShare(shareData))) {
            try {
                await navigator.share(shareData);
                setShareToast("Shared!");
                setTimeout(() => setShareToast(null), 1600);
                return;
            } catch (err) {
                // AbortError = user cancelled — don't fall through to copy noise
                if (err?.name === "AbortError") return;
            }
        }
        // 2. Fallback to clipboard copy with toast feedback
        const ok = await copyWithFallback(shareUrl);
        setShareToast(ok ? "Link copied!" : "Copy failed");
        setTimeout(() => setShareToast(null), 1800);
    }, [anime, copyWithFallback]);

    // Dimensions matching the smaller card layout requirements
    const defaultHeight = isGrid
      ? (isMobile ? '320px' : '385px')
      : (isMobile ? '260px' : '340px');
    const defaultWidth = isMobile ? '170px' : '220px';
    
    const height = customHeight || defaultHeight;
    const width = customWidth || defaultWidth;

    const cardStyle = {
        '--brand-color': anime.coverImage?.color || '#ff6b6b',
        height: height,
        width: isGrid ? '100%' : width,
        maxWidth: isGrid ? '100%' : width,   // grid: fill the cell; list: fixed width
        minHeight: height,
        minWidth: isGrid ? 'auto' : width,
        margin: '0'
    };

    // Low-spec detection was unreliable (fingerprint-spoofing reports fake low values),
    // so cards always use full motion and full-resolution images.
    const shouldReduceMotion = false;
    const shouldUseLowRes = false;

    const displayTitle = typeof anime?.title === 'object' 
        ? (anime.title.english || anime.title.romaji || anime.title.native || "Unknown Title")
        : (anime?.title || "Unknown Title");

    const romajiTitle = typeof anime?.title === 'object' ? anime.title.romaji : (anime?.title || "");
    const romajiSpaced = typeof romajiTitle === 'string'
        ? romajiTitle.toUpperCase().split("").join(" ")
        : "";

    const imageSrc = (shouldUseLowRes ? (anime.coverImage?.medium || anime.coverImage?.large) : (anime.coverImage?.extraLarge || anime.coverImage?.large)) || anime.bannerImage || '/placeholder-anime.jpg';

    // Parse Score (only render the badge when a real score exists)
    const hasScore = (anime.averageScore && anime.averageScore > 0) || (anime.score && anime.score > 0);
    const score = hasScore
        ? (anime.averageScore ? (anime.averageScore / 10).toFixed(1) : (anime.score / 10).toFixed(1))
        : "";

    // Parse Year
    const releaseYear = anime.year || (anime.startDate && anime.startDate.year) || "2024";

    // Parse Episodes (Ongoing if releasing, TBA if not released yet)
    const episodesVal = anime.episodes || anime.episodes_count || anime.totalEpisodes || null;
    const episodesText = episodesVal 
        ? `${episodesVal} Ep` 
        : (anime.status === 'RELEASING' ? 'Ongoing' : 'TBA');

    // Parse Genre
    const mainGenres = anime.genres && anime.genres.length > 0
        ? anime.genres.slice(0, 2).join(", ")
        : "Action, Fantasy";

    const Card = shouldReduceMotion ? 'div' : motion.div;

    return (
        <Card
            className={`anime-card-premium ${isGrid ? 'grid-mode' : ''}`}
            onClick={handleClick}
            style={{
                ...cardStyle,
                animationDelay: `${Math.min(index, 8) * 0.05}s`,
            }}
            {...(!shouldReduceMotion ? { whileTap: { scale: 0.98, transition: { duration: 0.1 } } } : {})}
        >
            {/* Top Rating and Bookmark overlay */}
            <div className="premium-card-header">
                {hasScore && (
                    <div className="premium-rating-badge">
                        <span className="premium-rating-star">★</span>
                        <span className="premium-rating-number">{score}</span>
                    </div>
                )}
                
                <button 
                    className={`premium-bookmark-btn ${isFavorite ? 'active' : ''}`}
                    onClick={handleFavorite}
                    aria-label={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
                    title={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
                >
                    <svg className="heart-svg-icon" viewBox="0 0 24 24" fill={isFavorite ? "#ff2a5f" : "none"} stroke="#ff2a5f" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '16px', height: '16px' }}>
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                    </svg>
                </button>
            </div>

            {/* Poster image background */}
            <div className="premium-card-poster">
                <img
                    src={imageSrc}
                    alt={displayTitle}
                    loading="lazy"
                    decoding="async"
                />
                <div className="premium-poster-fade" />
            </div>

            {/* Content Area */}
            <div className="premium-card-body">
                {/* Format outline pill */}
                <div className="premium-format-tag">
                    <span className="format-dot">○</span>
                    {anime.format || 'TV'}
                </div>

                {/* Big bold title */}
                <h2 className="premium-main-title">{displayTitle}</h2>





                {/* Metadata Row */}
                <div className="premium-meta-row">
                    <div className="premium-meta-col">
                        <svg className="meta-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                            <line x1="16" y1="2" x2="16" y2="6" />
                            <line x1="8" y1="2" x2="8" y2="6" />
                            <line x1="3" y1="10" x2="21" y2="10" />
                        </svg>
                        <div className="meta-info">
                            <span className="meta-label">RELEASED</span>
                            <span className="meta-val">{releaseYear}</span>
                        </div>
                    </div>
                    <div className="meta-separator" />
                    <div className="premium-meta-col">
                        <svg className="meta-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                            <line x1="8" y1="21" x2="16" y2="21" />
                            <line x1="12" y1="17" x2="12" y2="21" />
                        </svg>
                        <div className="meta-info">
                            <span className="meta-label">EPISODES</span>
                            <span className="meta-val">{episodesText}</span>
                        </div>
                    </div>
                    <div className="meta-separator" />
                    <div className="premium-meta-col">
                        <svg className="meta-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18" />
                            <line x1="7" y1="2" x2="7" y2="22" />
                            <line x1="17" y1="2" x2="17" y2="22" />
                            <line x1="2" y1="12" x2="22" y2="12" />
                            <line x1="2" y1="7" x2="7" y2="7" />
                            <line x1="2" y1="17" x2="7" y2="17" />
                            <line x1="17" y1="17" x2="22" y2="17" />
                            <line x1="17" y1="7" x2="22" y2="7" />
                        </svg>
                        <div className="meta-info">
                            <span className="meta-label">GENRE</span>
                            <span className="meta-val">{mainGenres}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Actions Bar Footer */}
            <div className="premium-card-footer">
                <button
                    className={`footer-action-item ${userListStatus === 'watching' ? 'active watching' : ''}`}
                    onClick={(e) => addToList('watching', e)}
                    title="Watching"
                >
                    <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5"/>
                        <path d="M15.4137 10.941C16.1954 11.4026 16.1954 12.5974 15.4137 13.059L10.6935 15.8458C9.93371 16.2944 9 15.7105 9 14.7868L9 9.21316C9 8.28947 9.93371 7.70561 10.6935 8.15419L15.4137 10.941Z" stroke="currentColor" strokeWidth="1.5"/>
                    </svg>
                </button>
                <button
                    className={`footer-action-item ${userListStatus === 'completed' ? 'active completed' : ''}`}
                    onClick={(e) => addToList('completed', e)}
                    title="Completed"
                >
                    <svg viewBox="0 0 1024 1024" width="14" height="14">
                        <path fill="currentColor" d="M512 64a448 448 0 1 1 0 896 448 448 0 0 1 0-896zm-55.808 536.384-99.52-99.584a38.4 38.4 0 1 0-54.336 54.336l126.72 126.72a38.272 38.272 0 0 0 54.336 0l262.4-262.464a38.4 38.4 0 1 0-54.272-54.336L456.192 600.384z"/>
                    </svg>
                </button>
                <button
                    className={`footer-action-item ${userListStatus === 'planned' ? 'active planned' : ''}`}
                    onClick={(e) => addToList('planned', e)}
                    title="Plan to Watch"
                >
                    <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
                        <path d="M5 6.2C5 5.07989 5 4.51984 5.21799 4.09202C5.40973 3.71569 5.71569 3.40973 6.09202 3.21799C6.51984 3 7.07989 3 8.2 3H15.8C16.9201 3 17.4802 3 17.908 3.21799C18.2843 3.40973 18.5903 3.71569 18.782 4.09202C19 4.51984 19 5.07989 19 6.2V21L12 16L5 21V6.2Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
                    </svg>
                </button>
                <div className="footer-separator" />
                <Link
                    to={animeUrl(anime.id, anime.title)}
                    className="footer-action-item"
                    onClick={(e)=> e.stopPropagation()}
                    title="View anime page"
                    aria-label={`View ${displayTitle} details`}
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><path d="M14 3h7v7"/><path d="M5 12v7a1 1 0 0 0 1 1h7"/><path d="M21 3L10 14"/></svg>
                </Link>
                <button className="footer-action-item" onClick={handleShare} title="Share" aria-label={`Share ${displayTitle}`} style={{ position: "relative" }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
                        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                    </svg>
                    {shareToast && (
                        <span style={{
                            position: "absolute", bottom: "calc(100% + 6px)", left: "50%", transform: "translateX(-50%)",
                            background: "rgba(15,15,25,0.96)", color: "#fff", fontSize: "11px", fontWeight: 600,
                            padding: "4px 8px", borderRadius: "6px", whiteSpace: "nowrap", pointerEvents: "none",
                            border: "1px solid rgba(139,92,246,.3)", zIndex: 10
                        }}>
                            {shareToast}
                        </span>
                    )}
                </button>
            </div>
        </Card>
    );
});

AnimeCardUI.displayName = 'AnimeCardUI';

export default AnimeCardUI;
