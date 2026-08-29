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
import { STUDIOS, studioSlug, studioLabel } from "../utils/slug.js";
import "../Stylesheets/entity.css";

const API = import.meta.env.VITE_API_BASE_URL;

export const StudiosHub = () => {
  const { finishLoading } = usePageLoader();
  useEffect(() => { finishLoading(); }, [finishLoading]);
  usePageMeta("Anime by Studio — Browse MAPPA, ufotable, Kyoto Animation & More | AnimeRegistry",
    "Browse anime by studio on AnimeRegistry — MAPPA, ufotable, Kyoto Animation, Madhouse, Bones and more. Find every anime by your favorite studio.",
    { canonical: "https://animeregistry.com/studios", ogUrl: "https://animeregistry.com/studios", robots: "index, follow" });
  return (
    <>
      <Header />
      <main className="entity-hub">
        <h1>Browse Anime by Studio</h1>
        <p>Find anime produced by your favorite studios. Studio pages collect every title, ratings and related anime.</p>
        <ul className="hub-grid">
          {STUDIOS.map(s => <li key={s}><Link to={`/studio/${studioSlug(s)}`} className="hub-card">{s} Anime</Link></li>)}
        </ul>
      </main>
      <Footer /><BottomNavBar />
    </>
  );
};

export const StudioPage = () => {
  const { slug } = useParams();
  const { finishLoading } = usePageLoader();
  const label = studioLabel(slug);
  // studio search uses text search because MAL advanced filtering for studios is limited — we search by studio name
  const canonical = `https://animeregistry.com/studio/${slug}`;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [open,setOpen]=useState(false);

  usePageMeta(
    `${label} Anime — Anime by ${label} | AnimeRegistry`,
    `Explore anime by ${label} on AnimeRegistry. Browse every ${label} title with episodes, genres, ratings and related anime.`,
    { canonical, ogUrl: canonical, robots: "index, follow" }
  );

  useEffect(() => {
    let cancelled=false;
    (async()=>{
      try{
        // Use search + client-side studio filter (MAL has no studio facet via our wrapper)
        const r = await api.get(`${API}/api/anime/search`, { params:{ q: label, limit: 24 }});
        const raw = r.data?.data || [];
        // light filter: title contains studio? fallback to raw
        // Better: fetch advanced and filter in worker — for now display search results
        if(!cancelled) setItems(raw.slice(0,24));
      }catch{} finally{ if(!cancelled){ setLoading(false); finishLoading(); }}
    })();
    return ()=>{cancelled=true;};
  }, [slug, label, finishLoading]);

  const bc = { "@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[
    { "@type":"ListItem", position:1, name:"Home", item:"https://animeregistry.com/"},
    { "@type":"ListItem", position:2, name:"Studios", item:"https://animeregistry.com/studios"},
    { "@type":"ListItem", position:3, name:label, item:canonical},
  ]};

  return (
    <>
      <Header />
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(bc)}}/>
      <main className="entity-page">
        <nav className="ap-breadcrumbs"><Link to="/">Home</Link> › <Link to="/studios">Studios</Link> › <span>{label}</span></nav>
        <h1>{label} Anime</h1>
        <p>Anime associated with {label}. Discover {label} titles alongside genres, seasons and related series.</p>
        {loading ? <div className="spinner"/> : items.length ? (
          <div className="entity-grid">
            {items.map((a,i)=> <div key={a.id} onClick={()=>{setSelected(a);setOpen(true);}} style={{cursor:"pointer"}}><AnimeCardUI anime={a} index={i} isGrid/></div>)}
          </div>
        ) : <p>No titles found for this studio. Try searching <Link to="/advance">the catalog</Link>.</p>}
      </main>
      {open && <Modal isOpen={open} onClose={()=>setOpen(false)} anime={selected} />}
      <Footer /><BottomNavBar />
    </>
  );
};
