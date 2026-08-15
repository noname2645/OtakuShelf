import React, { useEffect, useState, useCallback, useRef } from "react";
import axios from "axios";
import "../Stylesheets/relatedsection.css";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import AnimeCardUI from "./AnimeCardUI";

/* ── Scrollable Relation Group Component ──────────────────────────── */
const RelationGroup = ({ title, animeList, onSelect, type }) => {
  const scrollRef = useRef(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);

  const checkScroll = useCallback(() => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setShowLeftArrow(scrollLeft > 10);
      setShowRightArrow(scrollLeft < scrollWidth - clientWidth - 10);
    }
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      checkScroll();
      window.addEventListener("resize", checkScroll);
      el.addEventListener("scroll", checkScroll);
      // Check after a short delay for images/rendering
      const timeout = setTimeout(checkScroll, 500);
      return () => {
        window.removeEventListener("resize", checkScroll);
        el.removeEventListener("scroll", checkScroll);
        clearTimeout(timeout);
      };
    }
  }, [checkScroll, animeList]);

  const scroll = (direction) => {
    if (scrollRef.current) {
      const scrollAmount = direction === "left" ? -400 : 400;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  return (
    <div className="relation-group">
      <h4>{title}</h4>
      <div className="related-grid-wrapper">
        <AnimatePresence>
          {showLeftArrow && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="scroll-btn left"
              onClick={() => scroll("left")}
            >
              <ChevronLeft size={24} />
            </motion.button>
          )}
        </AnimatePresence>

        <div className="related-grid" ref={scrollRef}>
          {animeList.map((anime, index) => (
            anime && (
              <motion.div 
                key={`${anime.id || index}-${type}-${anime.source}`}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="anime-item"
              >
                <AnimeCardUI
                  anime={anime}
                  onClick={() => onSelect && onSelect(anime)}
                />
              </motion.div>
            )
          ))}
        </div>

        <AnimatePresence>
          {showRightArrow && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="scroll-btn right"
              onClick={() => scroll("right")}
            >
              <ChevronRight size={24} />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

const RelatedSection = ({ animeId, animeMalId, onSelect }) => {
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

  const isValidId = (id) => {
    return id && !isNaN(parseInt(id));
  };

  const isSequelOrPrequel = (relationType) => {
    if (!relationType) return false;
    const normalizedType = relationType?.toUpperCase();
    return normalizedType === "SEQUEL" ||
      normalizedType === "PREQUEL" ||
      normalizedType === "SEQUEL/PREQUEL" ||
      normalizedType?.includes("SEQUEL") ||
      normalizedType?.includes("PREQUEL");
  };

  const normalizeNode = (edge) => {
    const node = edge.node;
    if (!node) return null;
    const getTitleString = () => {
      if (!node.title) return "Untitled";
      if (typeof node.title === 'string') return node.title;
      return node.title.english || node.title.romaji || node.title.native || "Untitled";
    };

    return {
      id: node.id,
      idMal: node.idMal,
      title: getTitleString(),
      coverImage: {
        extraLarge: node.coverImage?.extraLarge || node.coverImage?.large,
        large: node.coverImage?.large || node.coverImage?.medium,
        medium: node.coverImage?.medium,
      },
      bannerImage: node.bannerImage,
      status: node.status,
      description: node.description,
      episodes: node.episodes,
      averageScore: node.averageScore,
      format: node.format,
      genres: node.genres || [],
      trailer: node.trailer,
      startDate: node.startDate,
      year: node.startDate?.year || node.seasonYear,
      relationType: edge.relationType,
      source: "mal",
      _originalData: node
    };
  };

  useEffect(() => {
    if (!isValidId(animeId) && !isValidId(animeMalId)) {
      setRelated([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let isMounted = true;

    const fetchData = async () => {
      setError(null);
      setLoading(true);

      try {
        // The backend resolves related anime from the official MAL API.
        const id = isValidId(animeId) ? animeId : animeMalId;
        const res = await axios.post(`${API}/api/anime/related`, { id }, { signal: controller.signal });
        const edges = res.data?.data || [];
        const normalized = edges
          .filter(edge => isSequelOrPrequel(edge.relationType))
          .map(normalizeNode)
          .filter(Boolean);

        if (isMounted) setRelated(normalized);
      } catch (err) {
        if (isMounted && !axios.isCancel(err)) {
          setError(err.message || "Failed to fetch related anime");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchData();
    return () => { isMounted = false; controller.abort(); };
  }, [animeId, animeMalId]);

  const renderSkeletonCards = (count = 3) => (
    <div className="related-grid">
      {Array.from({ length: count }, (_, index) => (
        <div key={`skeleton-${index}`} className="anime-item">
          <div className="card-skeleton">
            <div className="skeleton-header">
              <div className="skeleton-badge"></div>
              <div className="skeleton-btn"></div>
            </div>
            <div className="skeleton-image">
              <div className="skeleton-fade"></div>
            </div>
            <div className="skeleton-body">
              <div className="skeleton-tag"></div>
              <div className="skeleton-title"></div>
              <div className="skeleton-meta">
                <div className="skeleton-meta-item"></div>
                <div className="skeleton-meta-item"></div>
                <div className="skeleton-meta-item"></div>
              </div>
            </div>
            <div className="skeleton-footer">
              <div className="skeleton-footer-item"></div>
              <div className="skeleton-footer-item"></div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const formatRelationType = (relationType) => 
    relationType.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, l => l.toUpperCase());

  if (error) return <div className="error-message">Error: {error}</div>;

  if (loading) return (
    <div className="related-container">
      <div className="relation-group">
        <h4>Loading Related...</h4>
        {renderSkeletonCards(3)}
      </div>
    </div>
  );

  if (!related.length) return (
    <div className="no-related">
      Sequel or Prequel is not available for this anime
    </div>
  );

  const groupedRelated = related.reduce((acc, anime) => {
    const relType = anime.relationType || "RELATED";
    if (!acc[relType]) acc[relType] = [];
    acc[relType].push(anime);
    return acc;
  }, {});

  return (
    <div className="related-container">
      {Object.entries(groupedRelated).map(([relationType, animeList]) => (
        <RelationGroup 
          key={relationType} 
          type={relationType}
          title={formatRelationType(relationType)} 
          animeList={animeList} 
          onSelect={onSelect}
        />
      ))}
    </div>
  );
};

export default RelatedSection;