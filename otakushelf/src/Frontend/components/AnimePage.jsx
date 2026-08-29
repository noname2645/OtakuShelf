import React, { useState, useEffect, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Header } from "./header.jsx";
import BottomNavBar from "./bottom.jsx";
import Footer from "./footer.jsx";
import usePageMeta from "../hooks/usePageMeta.js";
import { usePageLoader } from "./PageLoaderContext.jsx";
import api from "../api.js";
import AnimeCardUI from "./AnimeCardUI.jsx";
import { animeCanonical, animeSlug, genreUrl, studioUrl } from "../utils/slug.js";
import "../Stylesheets/animePage.css";

const API = import.meta.env.VITE_API_BASE_URL;

function stripHtml(s) { return s ? s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() : ""; }
function truncate(s, n) { return s.length > n ? s.slice(0, n).trim() + " …" : s; }

function buildTitle(anime) {
  const t = anime.title?.english || anime.title?.romaji || anime.title?.native || "Anime";
  return `${t} — Episodes, Characters, Genres & Details | AnimeRegistry`;
}
function buildDescription(anime) {
  const t = anime.title?.english || anime.title?.romaji || "";
  const genres = (anime.genres || []).slice(0, 3).join(", ");
  const episodes = anime.episodes ? `${anime.episodes} episodes` : "episode info";
  const score = anime.averageScore ? ` rated ${(anime.averageScore / 10).toFixed(1)}/10` : "";
  const studio = (anime.studios || [])[0] ? ` by ${(anime.studios || []).slice(0, 2).join(", ")}` : "";
  const base = `Explore ${t} on AnimeRegistry, including ${episodes}${genres ? `, genres: ${genres}` : ""}${studio}${score}.`;
  const syn = truncate(stripHtml(anime.description || ""), 120);
  return syn ? `${base} ${syn}` : base;
}

function Breadcrumbs({ anime }) {
  const t = anime.title?.english || anime.title?.romaji || "Anime";
  return (
    <nav aria-label="Breadcrumb" className="ap-breadcrumbs">
      <Link to="/">Home</Link> <span aria-hidden>›</span>
      <Link to="/advance">Browse</Link> <span aria-hidden>›</span>
      <span aria-current="page">{t}</span>
    </nav>
  );
}

function JsonLd({ anime, canonical }) {
  const t = anime.title?.english || anime.title?.romaji || "";
  const image = anime.coverImage?.extraLarge || anime.coverImage?.large || "";
  const json = {
    "@context": "https://schema.org",
    "@type": "TVSeries",
    "name": t,
    "url": canonical,
    "image": image,
    "description": truncate(stripHtml(anime.description || ""), 300),
    "genre": anime.genres || [],
    "numberOfEpisodes": anime.episodes || undefined,
    "productionCompany": (anime.studios || []).map(s => ({ "@type": "Organization", "name": s })),
    "aggregateRating": anime.averageScore ? {
      "@type": "AggregateRating",
      "ratingValue": (anime.averageScore / 10).toFixed(1),
      "bestRating": "10",
      "worstRating": "1"
    } : undefined,
  };
  const bc = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://animeregistry.com/" },
      { "@type": "ListItem", position: 2, name: "Browse", item: "https://animeregistry.com/advance" },
      { "@type": "ListItem", position: 3, name: t, item: canonical },
    ]
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(json) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(bc) }} />
    </>
  );
}

const AnimePage = () => {
  const { id, slug } = useParams();
  const navigate = useNavigate();
  const { finishLoading } = usePageLoader();
  const [anime, setAnime] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const canonical = animeCanonical(id);
  const [copyToast, setCopyToast] = useState(null);

  const copyText = useCallback(async (text) => {
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(text); return true; } catch {}
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly",""); ta.style.position="fixed"; ta.style.opacity="0";
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); document.body.removeChild(ta);
      return ok;
    } catch { return false; }
  }, []);

  // enforce canonical redirect if slug is wrong or missing slug but we have title
  useEffect(() => {
    if (!anime) return;
    const correct = animeSlug(anime.title);
    if (slug && slug !== correct) {
      navigate(`/anime/${id}/${correct}`, { replace: true });
    }
  }, [anime, slug, id, navigate]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true); setError(null);
      try {
        const res = await api.get(`${API}/api/anime/anime/${id}`);
        if (cancelled) return;
        const data = res.data?.data;
        if (!data || !data.id) throw new Error("Not found");
        // indexability threshold — must have real content
        const hasEnough = !!(
          data.description && data.description.replace(/<[^>]*>/g, "").trim().length > 40 &&
          (data.genres?.length || data.episodes)
        );
        if (!hasEnough) {
          // still show but mark as thin — robots will be noindex via hook below
          data.__thin = true;
        }
        if (data.isAdult || data.nsfw === "black") data.__noindex = true;
        setAnime(data);
        // fetch related
        try {
          const r = await api.post(`${API}/api/anime/related`, { id: data.id });
          if (!cancelled && r.data?.data) setRelated(r.data.data.slice(0, 8));
        } catch {}
      } catch (e) {
        if (!cancelled) setError(e.response?.status === 404 ? "Anime not found" : "Failed to load anime");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => { if (!loading) finishLoading(); }, [loading, finishLoading]);

  const title = anime ? buildTitle(anime) : "Anime Details | AnimeRegistry";
  const desc = anime ? buildDescription(anime) : "Anime details, episodes, genres, characters, studios and ratings on AnimeRegistry.";
  const isNoIndex = !anime || anime.__thin || anime.__noindex || !!error;

  usePageMeta(
    title,
    desc,
    {
      canonical,
      ogUrl: canonical,
      ogType: "video.tv_show",
      ogImage: anime?.coverImage?.extraLarge || anime?.coverImage?.large || undefined,
      robots: isNoIndex ? "noindex, follow" : "index, follow, max-image-preview:large",
    }
  );

  if (loading) {
    return (
      <>
        <Header />
        <main className="ap-page"><div className="ap-loading"><div className="spinner" /><p>Loading anime…</p></div></main>
        <Footer /><BottomNavBar />
      </>
    );
  }
  if (error || !anime) {
    return (
      <>
        <Header />
        <main className="ap-page">
          <div className="ap-error">
            <h1>Anime not found</h1>
            <p>{error || "This anime does not exist."}</p>
            <Link to="/advance" className="ap-btn">Browse Catalog</Link>
          </div>
        </main>
        <Footer /><BottomNavBar />
      </>
    );
  }

  const t = anime.title?.english || anime.title?.romaji || anime.title?.native || "Untitled";
  const tRomaji = anime.title?.romaji || "";
  const tEnglish = anime.title?.english || "";
  const syn = stripHtml(anime.description || "");
  const studios = anime.studios || [];
  const genres = anime.genres || [];
  const hasRelated = related.length > 0;

  return (
    <>
      <Header />
      <JsonLd anime={anime} canonical={canonical} />
      <main className="ap-page">
        <Breadcrumbs anime={anime} />

        <header className="ap-hero">
          <div className="ap-poster">
            <img src={anime.coverImage?.extraLarge || anime.coverImage?.large || anime.bannerImage} alt={`${t} cover`} loading="eager" />
          </div>
          <div className="ap-meta">
            <h1 className="ap-title">{t}</h1>
            {tEnglish && tRomaji && tEnglish !== tRomaji && <p className="ap-altTitle">{tRomaji}</p>}
            <div className="ap-badges">
              {anime.format && <span className="ap-badge">{anime.format}</span>}
              {anime.status && <span className="ap-badge ap-status">{anime.status}</span>}
              {anime.episodes && <span className="ap-badge">{anime.episodes} episodes</span>}
              {anime.averageScore && <span className="ap-badge ap-score">★ {(anime.averageScore / 10).toFixed(1)}</span>}
              {anime.seasonYear && <span className="ap-badge">{anime.season} {anime.seasonYear}</span>}
            </div>

            <div className="ap-facts">
              {studios.length > 0 && (
                <div className="ap-fact"><span>Studio</span>
                  <span>{studios.map(s => <Link key={s} to={studioUrl(s)} className="ap-link">{s}</Link>).reduce((a, b) => <>{a}, {b}</>, null)}</span>
                </div>
              )}
              {anime.source && <div className="ap-fact"><span>Source</span><span>{anime.source}</span></div>}
              {anime.startDate?.year && <div className="ap-fact"><span>Aired</span><span>{anime.startDate?.year}{anime.endDate?.year ? ` – ${anime.endDate.year}` : ""}</span></div>}
              <div className="ap-fact"><span>Genres</span>
                <span className="ap-genres">
                  {genres.map(g => <Link key={g} to={genreUrl(g)} className="ap-genre">{g}</Link>)}
                </span>
              </div>
            </div>

            <div className="ap-actions">
              <Link to="/advance" className="ap-btn ap-btn-ghost">Browse Catalog</Link>
              <button
                onClick={async () => {
                  const displayUrl = `${window.location.origin}${animeUrl(anime.id, anime.title)}`;
                  // Prefer native share sheet, fallback to copy
                  const shareData = { title: t, text: `Check out ${t} on AnimeRegistry!`, url: displayUrl };
                  if (navigator.share && (!navigator.canShare || navigator.canShare(shareData))) {
                    try { await navigator.share(shareData); return; } catch (e) { if (e?.name === "AbortError") return; }
                  }
                  const ok = await copyText(displayUrl);
                  setCopyToast(ok ? "Link copied!" : "Copy failed");
                  setTimeout(() => setCopyToast(null), 1800);
                }}
                className="ap-btn ap-btn-ghost"
                type="button"
              >
                Share
              </button>
              <button
                onClick={async () => {
                  const ok = await copyText(canonical);
                  setCopyToast(ok ? "Link copied!" : "Copy failed");
                  setTimeout(() => setCopyToast(null), 1800);
                }}
                className="ap-btn ap-btn-ghost"
                type="button"
              >
                Copy Link
              </button>
              {copyToast && <span className="ap-copy-toast">{copyToast}</span>}
            </div>
          </div>
        </header>

        <section className="ap-section" aria-labelledby="ap-synopsis">
          <h2 id="ap-synopsis">Synopsis</h2>
          <p className="ap-synopsis">{syn || "No synopsis available."}</p>
        </section>

        <section className="ap-section" aria-labelledby="ap-details">
          <h2 id="ap-details">Details</h2>
          <dl className="ap-dl">
            <dt>Episodes</dt><dd>{anime.episodes ?? "Unknown"}</dd>
            <dt>Status</dt><dd>{anime.status ?? "Unknown"}</dd>
            <dt>Format</dt><dd>{anime.format ?? "Unknown"}</dd>
            <dt>Season</dt><dd>{anime.season ? `${anime.season} ${anime.seasonYear}` : "—"}</dd>
            <dt>Rating</dt><dd>{anime.averageScore ? `${(anime.averageScore / 10).toFixed(1)} / 10` : "—"}</dd>
            <dt>Studio{studios.length > 1 ? "s" : ""}</dt>
            <dd>{studios.length ? studios.map(s => <Link key={s} to={studioUrl(s)} className="ap-link">{s}</Link>).reduce((a,b)=> <>{a}, {b}</>, null) : "—"}</dd>
            <dt>Genres</dt>
            <dd>{genres.length ? genres.map(g => <Link key={g} to={genreUrl(g)} className="ap-link">{g}</Link>).reduce((a,b)=> <>{a}, {b}</>, null) : "—"}</dd>
          </dl>
        </section>

        {anime.trailer?.id && (
          <section className="ap-section">
            <h2>Trailer</h2>
            <div className="ap-trailer">
              <iframe width="560" height="315" src={`https://www.youtube.com/embed/${anime.trailer.id}`} title={`${t} trailer`} frameBorder="0" allowFullScreen loading="lazy" />
            </div>
          </section>
        )}

        {hasRelated && (
          <section className="ap-section">
            <h2>Related Anime</h2>
            <div className="ap-related-grid">
              {related.map(({ node }) => (
                node?.id ? (
                  <Link key={node.id} to={`/anime/${node.id}/${animeSlug(node.title)}`} className="ap-related-link">
                    <AnimeCardUI anime={node} isGrid />
                  </Link>
                ) : null
              ))}
            </div>
          </section>
        )}

        <section className="ap-section ap-internal">
          <h2>Explore More</h2>
          <ul className="ap-explore">
            <li><Link to="/advance" className="ap-link">Browse all anime</Link></li>
            <li><Link to="/genres" className="ap-link">Anime by genre</Link></li>
            <li><Link to="/studios" className="ap-link">Anime by studio</Link></li>
            <li><Link to="/seasons" className="ap-link">Seasonal anime</Link></li>
            {genres[0] && <li><Link to={genreUrl(genres[0])} className="ap-link">{genres[0]} anime</Link></li>}
          </ul>
        </section>
      </main>
      <Footer />
      <BottomNavBar />
    </>
  );
};

export default AnimePage;
