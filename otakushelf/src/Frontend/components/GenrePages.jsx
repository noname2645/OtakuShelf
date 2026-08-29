import React, { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { Header } from "./header.jsx";
import BottomNavBar from "./bottom.jsx";
import Footer from "./footer.jsx";
import usePageMeta from "../hooks/usePageMeta.js";
import { usePageLoader } from "./PageLoaderContext.jsx";
import api from "../api.js";
import AnimeCardUI from "./AnimeCardUI.jsx";
import Modal from "./modal.jsx";
import { GENRES, genreSlug, genreLabel } from "../utils/slug.js";
import "../Stylesheets/entity.css";

const API = import.meta.env.VITE_API_BASE_URL;

export const GenresHub = () => {
  const { finishLoading } = usePageLoader();
  useEffect(() => { finishLoading(); }, [finishLoading]);
  usePageMeta("Anime by Genre — Browse All Genres | AnimeRegistry",
    "Browse anime by genre on AnimeRegistry — Action, Romance, Fantasy, Comedy, Isekai and more. Find your next favorite anime by the genres you love.",
    { canonical: "https://animeregistry.com/genres", ogUrl: "https://animeregistry.com/genres", ogType: "website", robots: "index, follow" });
  const jsonLd = {
    "@context":"https://schema.org","@type":"CollectionPage","name":"Anime Genres",
    "url":"https://animeregistry.com/genres","description":"Browse anime by genre"
  };
  return (
    <>
      <Header /><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(jsonLd)}}/>
      <main className="entity-hub">
        <h1>Browse Anime by Genre</h1>
        <p>Explore anime by the genres you love. Each genre page shows curated titles, with filters and internal links to studios, seasons and related anime.</p>
        <ul className="hub-grid">
          {GENRES.map(g => (
            <li key={g}><Link to={`/genre/${genreSlug(g)}`} className="hub-card">{g} Anime</Link></li>
          ))}
        </ul>
      </main>
      <Footer /><BottomNavBar />
    </>
  );
};

export const GenrePage = () => {
  const { slug } = useParams();
  const { finishLoading } = usePageLoader();
  const label = genreLabel(slug);
  const valid = GENRES.some(g => genreSlug(g) === slug);
  const canonical = `https://animeregistry.com/genre/${slug}`;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [open, setOpen] = useState(false);

  // must call hook unconditionally
  usePageMeta(
    `${label} Anime — Best ${label} Anime to Watch | AnimeRegistry`,
    `Discover the best ${label} anime on AnimeRegistry. Browse top ${label.toLowerCase()} titles, ratings, episodes, studios and watchlists. Find your next ${label.toLowerCase()} anime today.`,
    { canonical, ogUrl: canonical, ogType: "website", robots: valid ? "index, follow" : "noindex, follow" }
  );

  useEffect(() => {
    if (!valid) { setLoading(false); finishLoading(); return; }
    let cancelled=false;
    (async () => {
      try {
        const r = await api.post(`${API}/api/anime/advanced-search`, { genre_in:[label], page:1, perPage:24 });
        if(!cancelled) setItems(r.data?.data?.items || []);
      } catch {} finally { if(!cancelled){ setLoading(false); finishLoading(); }}
    })();
    return ()=>{cancelled=true;};
  }, [slug, valid, label, finishLoading]);

  const bc = { "@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[
    { "@type":"ListItem", position:1, name:"Home", item:"https://animeregistry.com/"},
    { "@type":"ListItem", position:2, name:"Genres", item:"https://animeregistry.com/genres"},
    { "@type":"ListItem", position:3, name:label, item:canonical},
  ]};

  if (!valid) {
    return (
      <>
        <Header />
        <main className="entity-hub"><h1>Genre not found</h1><Link to="/genres">All Genres</Link></main>
        <Footer /><BottomNavBar />
      </>
    );
  }

  return (
    <>
      <Header />
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(bc)}}/>
      <main className="entity-page">
        <nav className="ap-breadcrumbs"><Link to="/">Home</Link> › <Link to="/genres">Genres</Link> › <span>{label}</span></nav>
        <h1>{label} Anime</h1>
        <p>Explore top {label.toLowerCase()} anime. Filter by season, year, score and more in <Link to="/advance" className="ap-link">Advanced Search</Link>, or jump to <Link to="/studios" className="ap-link">studios</Link> and <Link to="/seasons" className="ap-link">seasons</Link>.</p>
        {loading ? <div className="spinner"/> : items.length ? (
          <div className="entity-grid">
            {items.map((a,i)=> <div key={a.id} onClick={()=>{ setSelected(a); setOpen(true); }} style={{cursor:"pointer"}}><AnimeCardUI anime={a} index={i} isGrid/></div>)}
          </div>
        ) : <p>No titles found for this genre yet. Try <Link to="/advance">browsing the catalog</Link>.</p>}
      </main>
      {open && <Modal isOpen={open} onClose={()=>setOpen(false)} anime={selected} />}
      <Footer /><BottomNavBar />
    </>
  );
};
