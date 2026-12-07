import React, { useState, useEffect, useRef, useMemo, useCallback, startTransition, lazy, Suspense } from 'react';
import "../Stylesheets/home.css";
import axios from "axios";
import TrailerHero from './TrailerHero.jsx';
import { Header } from '../components/header.jsx';
import BottomNavBar from './bottom.jsx';
import Footer from './footer.jsx';
import HomeSEOContent from './HomeSEOContent.jsx';
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { usePageLoader } from './PageLoaderContext.jsx';
import { readCache, writeCache } from '../lib/storage.js';
import usePageMeta from '../hooks/usePageMeta.js';

const Modal = lazy(() => import('./modal.jsx'));

// API base URL
const API = import.meta.env.VITE_API_BASE_URL;

// Stale-while-revalidate key
const CACHE_KEY = 'animeSections_normalized_v3';
const STALE_TIME = 1000 * 60 * 60;

import AnimeCard from './AnimeCardUI.jsx';
// Section Component to manage its own "View More" state
// Map section titles to genre/filter hints for Advanced Search
const SECTION_GENRE_MAP = {
    'TOP AIRING': '?status=RELEASING',
    'TRENDING THIS WEEK': '?sort=TRENDING',
    'MOST WATCHED': '?sort=POPULARITY',
    'TOP RATED ALL TIME': '?sort=SCORE',
    'TOP MOVIES': '?type=MOVIE',
    'UPCOMING RELEASES': '?status=TBA',
};

const AnimeSection = React.memo(({ title, data, onOpenModal }) => {
    const scrollRef = useRef(null);
    const navigate = useNavigate();
    const isDraggingRef = useRef(false);
    const startXRef = useRef(0);
    const scrollLeftRef = useRef(0);
    const [isDragging, setIsDragging] = useState(false);

    const scroll = useCallback((direction) => {
        if (scrollRef.current) {
            const { scrollLeft, clientWidth } = scrollRef.current;
            const scrollAmount = clientWidth * 0.8;
            // Use native scrollTo with smooth behavior only for button presses (not drag)
            scrollRef.current.scrollTo({
                left: direction === 'left' ? scrollLeft - scrollAmount : scrollLeft + scrollAmount,
                behavior: 'smooth'
            });
        }
    }, []);

    const handleMouseDown = useCallback((e) => {
        if (!scrollRef.current) return;
        startXRef.current = e.pageX - scrollRef.current.offsetLeft;
        scrollLeftRef.current = scrollRef.current.scrollLeft;
        isDraggingRef.current = false;
    }, []);

    const handleMouseLeave = useCallback(() => {
        if (isDragging) setIsDragging(false);
        isDraggingRef.current = false;
        startXRef.current = 0;
    }, [isDragging]);

    const handleMouseUp = useCallback(() => {
        setTimeout(() => {
            setIsDragging(false);
            isDraggingRef.current = false;
        }, 50);
        startXRef.current = 0;
    }, []);

    const handleMouseMove = useCallback((e) => {
        if (startXRef.current === 0 || !scrollRef.current) return;
        
        const x = e.pageX - scrollRef.current.offsetLeft;
        const walk = (x - startXRef.current) * 2;
        
        if (Math.abs(walk) > 5) {
            if (!isDraggingRef.current) {
                isDraggingRef.current = true;
                setIsDragging(true);
            }
            e.preventDefault();
            scrollRef.current.scrollLeft = scrollLeftRef.current - walk;
        }
    }, []);

    // Single global mouseup to release drag if cursor leaves window
    useEffect(() => {
        const handleGlobalMouseUp = () => {
            if (isDraggingRef.current) {
                isDraggingRef.current = false;
                startXRef.current = 0;
                setIsDragging(false);
            }
        };
        window.addEventListener('mouseup', handleGlobalMouseUp, { passive: true });
        return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
    }, []);

    if (!data || data.length === 0) return null;

    return (
        <motion.div
            className="anime-carousel-section"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.05 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
        >
            <div className="modern-section-header">
                <div className="accent-bar"></div>
                <h2 className="header-title">{title}</h2>
                <button className="view-more-btn" onClick={() => navigate(`/advance${SECTION_GENRE_MAP[title] || ''}`)}>
                    Explore <span className="arrow">&rsaquo;</span>
                </button>
            </div>
            
            <div className={`carousel-wrapper ${isDragging ? 'dragging' : ''}`}>
                <div className="slider-btns">
                    <button
                        className="left-arrow"
                        onClick={() => scroll('left')}
                        aria-label="Scroll left"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                            <path fill="none" stroke="#ff5900ff" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="m10 17l5-5m0 0l-5-5" />
                        </svg>
                    </button>
                    <button
                        className="right-arrow"
                        onClick={() => scroll('right')}
                        aria-label="Scroll right"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                            <path fill="none" stroke="#ff5900ff" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="m10 17l5-5m0 0l-5-5" />
                        </svg>
                    </button>
                </div>
                <div 
                    className="anime-carousel" 
                    ref={scrollRef}
                    onMouseDown={handleMouseDown}
                    onMouseLeave={handleMouseLeave}
                    onMouseUp={handleMouseUp}
                    onMouseMove={handleMouseMove}
                    style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
                >
                    {data.map((anime, index) => (
                        <AnimeCard
                            key={`${title}-${anime.id || index}`}
                            anime={anime}
                            onClick={onOpenModal}
                            index={index}
                            isDragging={isDragging}
                        />
                    ))}
                </div>
            </div>
        </motion.div>
    );
});
AnimeSection.displayName = 'AnimeSection';

const AnimeHomepage = () => {
    const navigate = useNavigate();
    const { finishLoading } = usePageLoader();
    const location = useLocation();
    usePageMeta(
      "AnimeRegistry — Anime List & Tracker | Watchlist, Ratings, Stats",
      "Create your free anime list and track every series you watch. Rate anime, write reviews, earn badges, and import your MyAnimeList library today.",
      { canonical: "https://animeregistry.com/", ogUrl: "https://animeregistry.com/", ogType: "website", robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" }
    );
    useEffect(() => {
        window.__homeMounts = (window.__homeMounts || 0) + 1;
        console.log('HOME_MOUNT', window.__homeMounts);
        return () => console.log('HOME_UNMOUNT', window.__homeMounts);
    }, []);
    // State
    const [loading, setLoading] = useState(true);
    const [sections, setSections] = useState({
        topAiring: [],
        mostWatched: [],
        topMovies: [],
        trending: [],
        topRated: [],
        upcoming: []
    });

    // Search State — initialized from ?q= so the SearchAction schema is crawlable
    const [searchQuery, setSearchQuery] = useState(() => {
        if (typeof window === 'undefined') return "";
        return new URLSearchParams(window.location.search).get('q') || "";
    });
    const [searchResults, setSearchResults] = useState([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const [searchFailed, setSearchFailed] = useState(false);
    const [isSearching, setIsSearching] = useState(false);

    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedAnime, setSelectedAnime] = useState(null);
    const [isMobile, setIsMobile] = useState(false);
    const [isComputer, setIsComputer] = useState(true);

    const searchResultsRef = useRef(null);

    // Helpers
    const normalizeGridAnime = useCallback((anime) => {
        if (!anime) return null;
        return {
            id: anime.id || anime.mal_id || Math.random().toString(36).substr(2, 9),
            idMal: anime.idMal || anime.mal_id,
            title: anime.title?.english || anime.title?.romaji || anime.title?.native || anime.title || "Unknown Title",
            coverImage: {
                large: anime.coverImage?.large || anime.image_url || anime.images?.jpg?.large_image_url,
                extraLarge: anime.coverImage?.extraLarge || anime.images?.jpg?.large_image_url,
                medium: anime.coverImage?.medium || anime.images?.jpg?.image_url
            },
            bannerImage: anime.bannerImage || anime.images?.jpg?.large_image_url,
            description: anime.description || anime.synopsis || null,
            episodes: anime.episodes || anime.episodes_count || anime.totalEpisodes || null,
            averageScore: anime.averageScore || anime.score || anime.rating || null,
            status: anime.status || anime.airing_status || null,
            genres: anime.genres || [],
            studios: anime.studios?.edges?.map(e => e.node.name) || anime.studios?.nodes?.map(s => s.name) || (Array.isArray(anime.studios) ? anime.studios : []) || [],
            trailer: anime.trailer || null,
            format: anime.format || null,
            season: anime.season || null,
            year: anime.year || anime.startDate?.year || anime.seasonYear || null,
            startDate: anime.startDate || anime.aired?.from || null,
            endDate: anime.endDate || anime.aired?.to || null,
        };
    }, []);

    // Data Fetching — cache-first, then the API worker. Every request goes
    // through the backend (MAL requires the Client ID server-side, never in
    // the browser), and every step has a timeout so the skeleton can never
    // hang indefinitely.
    const hasSectionsContent = useCallback((obj) => {
        return !!obj && Object.values(obj).some(arr => arr?.length > 0);
    }, []);

    const normalizeSections = useCallback((data) => {
        return {
            topAiring: (data.topAiring || []).map(normalizeGridAnime).filter(Boolean),
            mostWatched: (data.mostWatched || []).map(normalizeGridAnime).filter(Boolean),
            topMovies: (data.topMovies || []).map(normalizeGridAnime).filter(Boolean),
            trending: (data.trending || []).map(normalizeGridAnime).filter(Boolean),
            topRated: (data.topRated || []).map(normalizeGridAnime).filter(Boolean),
            upcoming: (data.upcoming || []).map(normalizeGridAnime).filter(Boolean),
        };
    }, [normalizeGridAnime]);

    const loadRef = useRef(false);
    useEffect(() => {
      if (loadRef.current) return;
      loadRef.current = true;

      const controller = new AbortController();

      const loadWrapper = async () => {
          // 1. Fresh localStorage cache → render instantly, skip the network.
          const freshCache = readCache(CACHE_KEY, { maxAgeMs: STALE_TIME });
          if (freshCache && hasSectionsContent(freshCache)) {
              setSections(freshCache);
              setLoading(false);
              return;
          }

          // 2. Stale cache (any age) → render now, refresh in the background.
          const staleCache = readCache(CACHE_KEY);
          if (staleCache && hasSectionsContent(staleCache)) {
              setSections(staleCache);
              setLoading(false);
          }

          // 3. API worker (MAL-backed). On success we're done — no browser
          //    fallback is needed because the Client ID lives server-side.
          try {
              const response = await axios.get(`${API}/api/anime/anime-sections`, { timeout: 6000, signal: controller.signal });
              const data = response.data.data;
              if (hasSectionsContent(data)) {
                  const newSections = normalizeSections(data);
                  setSections(newSections);
                  writeCache(CACHE_KEY, newSections);
              }
          } catch (err) {
              if (err.name !== 'CanceledError') console.error("Backend fetch:", err.message);
          }

          if (!controller.signal.aborted) setLoading(false);
      };

      loadWrapper();

      return () => {
          controller.abort();
          loadRef.current = false;
      };
    }, [normalizeGridAnime, hasSectionsContent, normalizeSections]);

    // Tell the global loader the page is ready
    useEffect(() => {
        if (!loading) finishLoading();
    }, [loading, finishLoading, location.pathname]);

    // Check Mobile — use same singleton listener as AnimeCardUI (no extra window listener)
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth <= 768);
        setIsMobile(window.innerWidth <= 768); // set initial
        window.addEventListener('resize', handleResize, { passive: true });
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Detect whether device is a "computer" (supports hover + fine pointer)
    useEffect(() => {
        const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
        const update = () => setIsComputer(mq.matches);
        update();
        if (mq.addEventListener) mq.addEventListener('change', update);
        else mq.addListener(update);
        window.addEventListener('resize', update, { passive: true });
        return () => {
            if (mq.removeEventListener) mq.removeEventListener('change', update);
            else mq.removeListener(update);
            window.removeEventListener('resize', update);
        };
    }, []);

    // Search Logic — goes through the API worker (MAL-backed). The Client ID
    // stays on the backend, so the browser never talks to MAL directly.
    useEffect(() => {
        const query = searchQuery.trim();
        setSearchFailed(false);
        setSearchResults([]);
        if (!query) {
            setIsSearching(false);
            setSearchLoading(false);
            return;
        }

        setSearchLoading(true);
        setIsSearching(true);

        const controller = new AbortController();

        const searchTimer = setTimeout(async () => {
            try {
                const res = await axios.get(`${API}/api/anime/search`, {
                    params: { q: query, limit: 20 },
                    signal: controller.signal,
                    timeout: 8000,
                });
                const media = res.data?.data || [];
                if (!controller.signal.aborted) setSearchResults(media.map(normalizeGridAnime).filter(Boolean));
            } catch (err) {
                if (!controller.signal.aborted) {
                    setSearchFailed(true);
                    console.error("Search error", err);
                }
            } finally {
                if (!controller.signal.aborted) setSearchLoading(false);
            }
        }, 500);

        return () => {
            clearTimeout(searchTimer);
            controller.abort();
        };
    }, [searchQuery, normalizeGridAnime]);

    // Keep the ?q= param in sync with the search box (no reload, SEO SearchAction target)
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const url = new URL(window.location.href);
        const trimmed = searchQuery.trim();
        if (trimmed) url.searchParams.set('q', trimmed);
        else url.searchParams.delete('q');
        if (url.href !== window.location.href) {
            window.history.replaceState(window.history.state, '', url.toString());
        }
    }, [searchQuery]);

    // Auto-scroll to search results so user doesn't have to scroll past the hero
    useEffect(() => {
        if (isSearching && searchResultsRef.current) {
            searchResultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [isSearching]);


    // ── Deep-link: /anime/:id/:slug?  → open modal, close → redirect to / ──
    const { id: paramId } = useParams();
    const deepLinkId = useMemo(() => {
        if (paramId) return paramId;
        const qp = new URLSearchParams(location.search);
        return qp.get('anime') || qp.get('animeId') || null;
    }, [paramId, location.search]);

    useEffect(() => {
        if (!deepLinkId) return;
        const currentId = selectedAnime?.id ? String(selectedAnime.id) : null;
        if (currentId === String(deepLinkId)) return;
        const controller = new AbortController();
        const fetchDeepLink = async () => {
            try {
                const res = await axios.get(`${API}/api/anime/anime/${deepLinkId}`, { timeout: 6000, signal: controller.signal });
                const data = res.data?.data;
                if (!controller.signal.aborted && data?.id) {
                    const normalized = normalizeGridAnime(data);
                    if (normalized) {
                        startTransition(() => {
                            setSelectedAnime(normalized);
                            setIsModalOpen(true);
                        });
                    }
                }
            } catch (e) {
                if (!controller.signal.aborted) console.error("Deep-link anime fetch failed", e?.message);
            }
        };
        fetchDeepLink();
        return () => controller.abort();
    }, [deepLinkId, normalizeGridAnime, selectedAnime?.id]);

    // Modal Handlers
    const openModal = useCallback((anime) => {
        // startTransition keeps the main thread responsive (better INP) while the
        // heavy modal mounts in a non-blocking concurrent update.
        startTransition(() => {
            setSelectedAnime(anime);
            setIsModalOpen(true);
        });
    }, []);

    const closeModal = useCallback(() => {
        setSelectedAnime(null);
        setIsModalOpen(false);
        if (deepLinkId) {
            navigate("/", { replace: true });
        }
    }, [deepLinkId, navigate]);

    const handleOpenRelatedAnime = useCallback((related) => {
        setSelectedAnime(related);
    }, []);



    return (
        <>
            <BottomNavBar />
            <div className="homepage">
                <div className="main-content">
                    <Header showSearch={isComputer} searchValue={searchQuery} onSearchChange={setSearchQuery} />

                    <TrailerHero onOpenModal={openModal} isMobile={isMobile} />

                    <main className="anime-sections" ref={searchResultsRef}>
                        {isSearching ? (
                            <div className="anime-section-container">
                                {searchLoading ? (
                                    <div className="loading-search">
                                        <div className="spinner"></div>
                                        <p>Searching...</p>
                                    </div>
                                ) : searchResults.length === 0 ? (
                                    <div className="search-empty-state">
                                        <div className="search-empty-icon">🔍</div>
                                        <h3>{searchFailed ? "Search unavailable" : "No results found"}</h3>
                                        <p>{searchFailed ? "Try again in a moment." : "Try a different title or check the spelling."}</p>
                                        <button className="view-more-btn" onClick={() => navigate('/advance')} style={{ marginTop: '12px' }}>
                                            Try Advanced Search <span className="arrow">&rsaquo;</span>
                                        </button>
                                    </div>
                                ) : (
                                    <div className="anime-grid">
                                        {searchResults.map((anime, index) => (
                                            <AnimeCard
                                                key={`search-${anime.id}`}
                                                anime={anime}
                                                onClick={openModal}
                                                index={index}
                                                isGrid={true}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <>
                                <AnimeSection
                                    title="TRENDING THIS WEEK"
                                    data={sections.trending}
                                    onOpenModal={openModal}
                                />
                                <AnimeSection
                                    title="TOP AIRING"
                                    data={sections.topAiring}
                                    onOpenModal={openModal}
                                />
                                <AnimeSection
                                    title="UPCOMING RELEASES"
                                    data={sections.upcoming}
                                    onOpenModal={openModal}
                                />
                                <AnimeSection
                                    title="TOP MOVIES"
                                    data={sections.topMovies}
                                    onOpenModal={openModal}
                                />
                                <AnimeSection
                                    title="MOST WATCHED"
                                    data={sections.mostWatched}
                                    onOpenModal={openModal}
                                />
                                <AnimeSection
                                    title="TOP RATED ALL TIME"
                                    data={sections.topRated}
                                    onOpenModal={openModal}
                                />
                            </>
                        )}
                    </main>

                    {/* On-page SEO content: anime list info, FAQ and CTA */}
                    <HomeSEOContent />

                    {/* Company Footer */}
                    <Footer />
                </div>

                <Suspense fallback={null}>
                    <AnimatePresence>
                        {isModalOpen && selectedAnime && (
                            <Modal
                                isOpen={isModalOpen}
                                onClose={closeModal}
                                anime={selectedAnime}
                                onOpenAnime={handleOpenRelatedAnime}
                            />
                        )}
                    </AnimatePresence>
                </Suspense>
            </div>
        </>
    );
};

export default React.memo(AnimeHomepage);