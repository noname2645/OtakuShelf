import React, { useState, useEffect, useCallback, useRef, startTransition } from "react";
import axios from "axios";
import styles from "../Stylesheets/advancedsearch.module.css";
import Modal from "./modal.jsx";
import { Header } from '../components/header.jsx';
import BottomNavBar from "../components/bottom.jsx";
import "../Stylesheets/home.css";
import AnimeCardUI from "./AnimeCardUI.jsx";
import Search from "../images/search.png";
import usePageMeta from "../hooks/usePageMeta.js";

// Anime data flows through the backend (MAL-backed). The MAL Client ID lives
// server-side, so the browser never talks to MAL directly.
const API = import.meta.env.VITE_API_BASE_URL;

// Memoized constants to prevent recreation - filtered for appropriate content
const ANIME_GENRES = [
  "Action",
  "Adventure",
  "Avant Garde",
  "Award Winning",
  "Boys Love",
  "Comedy",
  "Drama",
  "Ecchi",
  "Fantasy",
  "Girls Love",
  "Gourmet",
  "Horror",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Suspense",
  "Thriller",
];

const ANIME_SEASONS = ["WINTER", "SPRING", "SUMMER", "FALL"];

const FILTER_OPTIONS = {
  type: ["TV", "MOVIE", "OVA", "ONA", "SPECIAL", "MUSIC"],
  status: ["FINISHED", "RELEASING", "TBA"]
};

const PAGE_SIZE = 20;
const DISCOVERY_SECTIONS = ["trending", "topMovies", "topAiring", "upcoming"];
const DEFAULT_FILTERS = {
  type: [],
  status: [],
  minimumScore: 0,
  season: "",
  seasonYear: "",
  genres: [],
};

function discoverAnime(sections) {
  const rankings = DISCOVERY_SECTIONS.map(key => sections?.[key] || []);
  const items = new Map();
  // Alternate rankings so movies and currently airing shows both appear near the top.
  for (let index = 0; index < Math.max(...rankings.map(ranking => ranking.length)); index++) {
    for (const ranking of rankings) {
      const anime = ranking[index];
      const id = anime?.idMal ?? anime?.id;
      if (id != null && !items.has(String(id))) items.set(String(id), anime);
    }
  }
  return [...items.values()];
}

function AdvancedSearch() {
  usePageMeta(
    "Browse Anime Catalog — Advanced Search & Filters | AnimeRegistry",
    "Browse the AnimeRegistry catalog. Filter by genre, season, year, score, format and airing status to find your next favorite anime. Discover trending, top-rated and upcoming titles.",
    { canonical: "https://animeregistry.com/advance", ogUrl: "https://animeregistry.com/advance", ogType: "website", robots: "index, follow, max-image-preview:large" }
  );
  const [searchText, setSearchText] = useState("");
  const [isSearchPopupOpen, setIsSearchPopupOpen] = useState(false);
  const [filterOptions, setFilterOptions] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const type = params.get("type");
    const status = params.get("status");
    return {
      ...DEFAULT_FILTERS,
      type: FILTER_OPTIONS.type.includes(type) ? [type] : [],
      status: FILTER_OPTIONS.status.includes(status) ? [status] : [],
    };
  });

  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [currentOpenDropdown, setCurrentOpenDropdown] = useState(null);
  const [currentPageNumber, setCurrentPageNumber] = useState(1);
  const [hasMorePages, setHasMorePages] = useState(false);
  const [requestFailed, setRequestFailed] = useState(false);
  const activeRequest = useRef(null);
  const discoveryItems = useRef([]);
  const showDiscovery = !searchText.trim() &&
    !filterOptions.type.length && !filterOptions.status.length &&
    !filterOptions.genres.length && !filterOptions.season &&
    !filterOptions.seasonYear && !(filterOptions.minimumScore > 0);

  // Modal state
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [selectedAnimeForModal, setSelectedAnimeForModal] = useState(null);

  // Optimized dropdown toggle
  const toggleDropdown = useCallback((dropdownName) => {
    setCurrentOpenDropdown(prev => prev === dropdownName ? null : dropdownName);
  }, []);

  // Optimized checkbox handler
  const handleCheckboxChange = useCallback((value, filterField) => {
    setFilterOptions(prev => {
      const currentList = prev[filterField];
      const newList = currentList.includes(value)
        ? currentList.filter(item => item !== value)
        : [...currentList, value];

      return { ...prev, [filterField]: newList };
    });
  }, []);

  // Optimized input handler
  const handleInputChange = useCallback((event) => {
    const { name, value } = event.target;
    setFilterOptions(prev => ({
      ...prev,
      [name]: name === "minimumScore" ? parseFloat(value) : value
    }));
  }, []);

  // Simplified anime data cleanup
  const cleanUpAnimeData = useCallback((rawAnime) => {
    if (!rawAnime) {
      return {
        id: Math.random().toString(36).substr(2, 9),
        title: "Unknown Title",
        coverImage: {
          large: '/placeholder-cover.png',
          extraLarge: '/placeholder-cover.png',
          medium: '/placeholder-cover.png',
          color: null
        },
        bannerImage: '/placeholder-banner.png',
        description: "No description available",
        episodes: 0,
        duration: 0,
        format: "Unknown",
        status: "Unknown",
        genres: [],
        startDate: null,
        endDate: null,
        season: null,
        year: null,
        score: "N/A",
        averageScore: "N/A",
        source: "Unknown",
        trailer: null,
        studios: { nodes: [] },
        relations: { edges: [] },
        _originalData: {}
      };
    }

    // Safely extract title
    let bestTitle = "Untitled";
    if (typeof rawAnime.title === "string") {
      bestTitle = rawAnime.title;
    } else if (rawAnime.title && typeof rawAnime.title === "object") {
      bestTitle = rawAnime.title.userPreferred ||
        rawAnime.title.romaji ||
        rawAnime.title.english ||
        rawAnime.title.native ||
        "Untitled";
    }

    // Safely extract dates
    const startDate = rawAnime.startDate || null;
    const endDate = rawAnime.endDate || null;

    // Clean trailer data
    const trailer = rawAnime.trailer ? {
      id: rawAnime.trailer.id || null,
      site: rawAnime.trailer.site || null,
      thumbnail: rawAnime.trailer.thumbnail || null
    } : null;

    // Clean studios data (legacy edges/nodes, or MAL name array)
    const studios = Array.isArray(rawAnime.studios)
      ? rawAnime.studios.map(name => ({ name: name || "Unknown Studio" }))
      : {
          nodes: rawAnime.studios?.nodes?.map(node => ({
            name: node.name || "Unknown Studio"
          })) || []
        };

    // Clean relations data to prevent object rendering issues
    const relations = {
      edges: (rawAnime.relations?.edges || rawAnime.related || [])
        .map(edge => ({
          relationType: edge.relationType || "RELATED",
          node: edge.node ? {
            id: edge.node.id,
            idMal: edge.node.idMal,
            title: typeof edge.node.title === 'string'
              ? edge.node.title
              : {
                romaji: edge.node.title?.romaji || "",
                english: edge.node.title?.english || "",
                native: edge.node.title?.native || "",
                userPreferred: edge.node.title?.userPreferred || ""
              },
            coverImage: edge.node.coverImage || {
              large: '/placeholder-cover.png',
              extraLarge: '/placeholder-cover.png',
              medium: '/placeholder-cover.png',
              color: null
            },
            format: edge.node.format || "Unknown",
            status: edge.node.status || "Unknown",
            episodes: edge.node.episodes || 0,
            averageScore: edge.node.averageScore || null
          } : null
        })).filter(edge => edge.node !== null) || []
    };

    return {
      id: rawAnime.id || Math.random().toString(36).substr(2, 9),
      idMal: rawAnime.idMal || undefined,
      title: bestTitle,
      coverImage: {
        large: rawAnime.coverImage?.large || '/placeholder-cover.png',
        extraLarge: rawAnime.coverImage?.extraLarge || '/placeholder-cover.png',
        medium: rawAnime.coverImage?.medium || '/placeholder-cover.png',
        color: rawAnime.coverImage?.color || null
      },
      bannerImage: rawAnime.bannerImage || '/placeholder-banner.png',
      description: rawAnime.description || "No description available",
      episodes: rawAnime.episodes || 0,
      duration: rawAnime.duration || 0,
      format: rawAnime.format || "Unknown",
      status: rawAnime.status || "Unknown",
      genres: Array.isArray(rawAnime.genres) ? rawAnime.genres : [],
      startDate: startDate,
      endDate: endDate,
      season: rawAnime.season || "Unknown",
      year: rawAnime.seasonYear || null,
      score: rawAnime.averageScore ?? rawAnime.meanScore ?? "N/A",
      seasonYear: rawAnime.seasonYear || null,
      averageScore: rawAnime.averageScore ?? rawAnime.meanScore ?? "N/A",
      source: rawAnime.source || "Unknown",
      trailer: trailer,
      studios: studios,
      relations: relations,
      _originalData: rawAnime
    };
  }, []);

  const searchForAnime = useCallback(async (pageNumber, isNewSearch) => {
    if (!isNewSearch && activeRequest.current) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const requestOptions = { signal: controller.signal, timeout: 10000 };

    setRequestFailed(false);
    setIsSearching(isNewSearch);
    setIsLoadingMore(!isNewSearch);

    try {
      let items;
      let hasNextPage;
      if (showDiscovery) {
        if (isNewSearch) {
          const response = await axios.get(`${API}/api/anime/anime-sections`, requestOptions);
          if (controller.signal.aborted) return;
          discoveryItems.current = discoverAnime(response.data?.data);
        }
        const offset = (pageNumber - 1) * PAGE_SIZE;
        items = discoveryItems.current.slice(offset, offset + PAGE_SIZE);
        hasNextPage = discoveryItems.current.length > offset + PAGE_SIZE;
      } else {
        const payload = { page: pageNumber, perPage: PAGE_SIZE };
        const query = searchText.trim();
        if (query) payload.search = query;
        if (filterOptions.type.length) payload.format_in = filterOptions.type;
        if (filterOptions.status.length) payload.status_in = filterOptions.status;
        if (filterOptions.genres.length) payload.genre_in = filterOptions.genres;
        if (filterOptions.minimumScore > 0) payload.averageScore_greater = Math.floor(filterOptions.minimumScore * 10);
        if (filterOptions.season) payload.season = filterOptions.season;
        const year = parseInt(filterOptions.seasonYear, 10);
        if (year > 1900) payload.seasonYear = year;

        const response = await axios.post(`${API}/api/anime/advanced-search`, payload, requestOptions);
        const data = response.data?.data;
        if (!Array.isArray(data?.items)) throw new Error("Invalid search response");
        items = data.items;
        hasNextPage = !!data.pageInfo?.hasNextPage;
      }

      if (controller.signal.aborted) return;
      const results = items.filter(Boolean).map(cleanUpAnimeData);
      setSearchResults(previous => {
        if (isNewSearch) return results;
        const seen = new Set(previous.map(anime => anime.id));
        return [...previous, ...results.filter(anime => !seen.has(anime.id))];
      });
      setCurrentPageNumber(pageNumber);
      setHasMorePages(hasNextPage);
    } catch (error) {
      if (!controller.signal.aborted) {
        if (isNewSearch) setSearchResults([]);
        setRequestFailed(true);
        console.error("Anime catalogue request failed", error);
      }
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setIsSearching(false);
        setIsLoadingMore(false);
      }
    }
  }, [showDiscovery, searchText, filterOptions, cleanUpAnimeData]);

  useEffect(() => {
    setIsSearching(true);
    setIsLoadingMore(false);
    setHasMorePages(false);
    const timer = setTimeout(() => searchForAnime(1, true), showDiscovery ? 0 : 300);
    return () => {
      clearTimeout(timer);
      const pending = activeRequest.current;
      activeRequest.current = null;
      pending?.abort();
    };
  }, [searchForAnime, showDiscovery]);

  // Optimized infinite scroll
  const handleScrollToBottom = useCallback(() => {
    if (isSearching || isLoadingMore || requestFailed || !hasMorePages || searchResults.length === 0) return;

    const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
    if (scrollTop + clientHeight >= scrollHeight - 200) {
      searchForAnime(currentPageNumber + 1, false);
    }
  }, [isSearching, isLoadingMore, hasMorePages, currentPageNumber, requestFailed, searchResults.length, searchForAnime]);

  useEffect(() => {
    window.addEventListener('scroll', handleScrollToBottom, { passive: true });
    return () => window.removeEventListener('scroll', handleScrollToBottom);
  }, [handleScrollToBottom]);

  // Modal handlers
  const showAnimeDetails = useCallback((anime) => {
    startTransition(() => {
      setSelectedAnimeForModal(anime);
      setIsModalVisible(true);
    });
  }, []);

  const hideAnimeDetails = useCallback(() => {
    setSelectedAnimeForModal(null);
    setIsModalVisible(false);
  }, []);

  // Reset filters
  const clearAllFilters = useCallback(() => {
    setFilterOptions(DEFAULT_FILTERS);
    setSearchText("");
  }, []);

  // Memoized filter count
  const getFilterCount = useCallback((filterArray) => {
    return filterArray.length > 0 ? `(${filterArray.length})` : "";
  }, []);

  // Render dropdown options
  const renderCheckboxOptions = useCallback((options, filterKey, gridClass = "optionsGrid") => (
    <div className={styles.dropdownContent}>
      <div className={styles[gridClass]}>
        {options.map(option => (
          <label key={option} className={styles.checkboxLabel}>
            <input
              type="checkbox"
              value={option}
              checked={filterOptions[filterKey].includes(option)}
              onChange={() => handleCheckboxChange(option, filterKey)}
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
    </div>
  ), [filterOptions, handleCheckboxChange]);

  return (
    <>
      <Header
        showSearch={true}
        hideSearchOnMobile={true}
        searchValue={searchText}
        onSearchChange={setSearchText}
      />

      {isSearchPopupOpen && (
        <div className={styles.searchOverlay}>
          <div className={styles.searchPopup}>
            <div className={styles.searchPopupHeader}>
              <span>Search Anime</span>
              <button
                className={styles.searchPopupClose}
                onClick={() => setIsSearchPopupOpen(false)}
                aria-label="Close search"
              >
                ×
              </button>
            </div>
            <div className={styles.searchPopupBody}>
              <div className={styles.searchInputWrapper}>
                <img src={Search} alt="Search" className={styles.searchIcon} />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search anime..."
                  className={styles.searchPopupInput}
                  autoFocus
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation Component */}
      <BottomNavBar />

      <div className={styles.advancedSearchContainer}>
        {/* Optimized Filter Dropdowns */}
        <div className={styles.dropdownFilters}>
          {/* Type Filter */}
          <div className={`${styles.dropdown} ${currentOpenDropdown === "type" ? styles.dropdownActive : ""}`}>
            <button
              className={styles.dropdownToggle}
              onClick={() => toggleDropdown("type")}
            >
              Type {getFilterCount(filterOptions.type)}
              <span className={styles.dropdownArrow}>▼</span>
            </button>
            <div className={styles.dropdownMenu}>
              {renderCheckboxOptions(FILTER_OPTIONS.type, "type")}
            </div>
          </div>

          {/* Status Filter */}
          <div className={`${styles.dropdown} ${currentOpenDropdown === "status" ? styles.dropdownActive : ""}`}>
            <button
              className={styles.dropdownToggle}
              onClick={() => toggleDropdown("status")}
            >
              Status {getFilterCount(filterOptions.status)}
              <span className={styles.dropdownArrow}>▼</span>
            </button>
            <div className={styles.dropdownMenu}>
              {renderCheckboxOptions(FILTER_OPTIONS.status, "status")}
            </div>
          </div>

          {/* Score Filter */}
          <div className={`${styles.dropdown} ${currentOpenDropdown === "score" ? styles.dropdownActive : ""}`}>
            <button
              className={styles.dropdownToggle}
              onClick={() => toggleDropdown("score")}
            >
              Score ({filterOptions.minimumScore})
              <span className={styles.dropdownArrow}>▼</span>
            </button>
            <div className={styles.dropdownMenu}>
              <div className={styles.scoreRange}>
                <div className={styles.rangeInput}>
                  <label>Min Score: {filterOptions.minimumScore}</label>
                  <input
                    type="range"
                    name="minimumScore"
                    min="0"
                    max="10"
                    step="0.5"
                    value={filterOptions.minimumScore}
                    onChange={handleInputChange}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Genres Filter */}
          <div className={`${styles.dropdown} ${currentOpenDropdown === "genres" ? styles.dropdownActive : ""}`}>
            <button
              className={styles.dropdownToggle}
              onClick={() => toggleDropdown("genres")}
            >
              Genres {getFilterCount(filterOptions.genres)}
              <span className={styles.dropdownArrow}>▼</span>
            </button>
            <div className={`${styles.dropdownMenu} ${styles.genresMenu}`}>
              {renderCheckboxOptions(ANIME_GENRES, "genres", "genresGrid")}
            </div>
          </div>

          {/* Season Filter */}
          <div className={`${styles.dropdown} ${currentOpenDropdown === "season" ? styles.dropdownActive : ""}`}>
            <button
              className={styles.dropdownToggle}
              onClick={() => toggleDropdown("season")}
            >
              Season {filterOptions.season ? `(${filterOptions.season})` : ""}
              <span className={styles.dropdownArrow}>▼</span>
            </button>
            <div className={styles.dropdownMenu}>
              <div className={styles.dropdownContent}>
                <div className={styles.seasonGrid}>
                  {ANIME_SEASONS.map(season => (
                    <label key={season} className={styles.checkboxLabel}>
                      <input
                        type="radio"
                        name="season"
                        value={season}
                        checked={filterOptions.season === season}
                        onChange={handleInputChange}
                      />
                      <span>{season}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Year Filter */}
          <div className={`${styles.dropdown} ${currentOpenDropdown === "seasonYear" ? styles.dropdownActive : ""}`}>
            <button
              className={styles.dropdownToggle}
              onClick={() => toggleDropdown("seasonYear")}
            >
              Year {filterOptions.seasonYear || ""}
              <span className={styles.dropdownArrow}>▼</span>
            </button>
            <div className={styles.dropdownMenu}>
              <div className={styles.dropdownContent}>
                <input
                  type="number"
                  name="seasonYear"
                  placeholder="Enter year (e.g., 2024)"
                  value={filterOptions.seasonYear}
                  onChange={handleInputChange}
                  className={styles.textInput}
                  min="1960"
                  max={new Date().getFullYear() + 5}
                />
              </div>
            </div>
          </div>

          {/* Reset Button */}
          <button className={styles.resetBtn} onClick={clearAllFilters}>
            Reset Filters
          </button>
        </div>

        {/* Search Results Section */}
        <div className={styles.mobileSearchBarButtonWrapper}>
          <button
            className={styles.mobileSearchBarButton}
            onClick={() => setIsSearchPopupOpen(true)}
            type="button"
          >
            Tap to search anime
          </button>
        </div>

        <div className={styles.resultsSection}>
          {isSearching && <div className={styles.loader} role="status" aria-label="Loading anime" />}



          {/* Optimized Anime Grid using shared component */}
          <div className={styles.animeGrid}>
            {searchResults.map((anime, index) => (
              <div key={anime.id} className={styles.animeCard}>
                <AnimeCardUI 
                   anime={anime} 
                   index={index} 
                   isGrid={true} 
                   onClick={showAnimeDetails} 
                />
              </div>
            ))}
          </div>

          {/* Loading States */}
          {isLoadingMore && (
            <div className={styles.loadingMore}>
              <div className={styles.loader}></div>
            </div>
          )}

          {!isSearching && !hasMorePages && searchResults.length > 0 && (
            <div className={styles.endOfResults}>
              <p>End of results</p>
            </div>
          )}

          {!isSearching && requestFailed && (
            <div className={styles.noResults} role="status">
              <p>Couldn?t load anime. Please try again.</p>
              <button type="button" onClick={() => searchForAnime(searchResults.length ? currentPageNumber + 1 : 1, !searchResults.length)}>
                Try again
              </button>
            </div>
          )}

          {!isSearching && !requestFailed && searchResults.length === 0 && (
            <div className={styles.noResults}>
              <p>{showDiscovery ? "No trending titles are available right now." : "No results found. Try adjusting your filters or search terms."}</p>
            </div>
          )}
        </div>

        {/* Modal for Anime Details */}
        <Modal
          isOpen={isModalVisible}
          onClose={hideAnimeDetails}
          anime={selectedAnimeForModal}
          onOpenAnime={setSelectedAnimeForModal}
        />
      </div>
    </>
  );
}

export default AdvancedSearch;