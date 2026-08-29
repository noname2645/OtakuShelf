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
import "../Stylesheets/entity.css";

const API = import.meta.env.VITE_API_BASE_URL;
const SEASONS = ["winter","spring","summer","fall"];

export const SeasonsHub = () => {
  const { finishLoading } = usePageLoader();
  useEffect(()=>{ finishLoading();},[finishLoading]);
  usePageMeta("Seasonal Anime — Winter, Spring, Summer, Fall by Year | AnimeRegistry",
    "Browse seasonal anime on AnimeRegistry — Winter, Spring, Summer and Fall lineups by year. Find new, airing and upcoming anime every season.",
    { canonical:"https://animeregistry.com/seasons", robots:"index, follow"});
  const year = new Date().getFullYear();
  const years = [year+1, year, year-1, year-2];
  return (
    <>
      <Header />
      <main className="entity-hub">
        <h1>Seasonal Anime</h1>
        <p>Browse anime by season and year — discover what aired, what's airing and what's coming next.</p>
        {years.map(y=> (
          <section key={y}>
            <h2>{y}</h2>
            <div className="hub-grid">
              {SEASONS.map(s=> <Link key={`${y}-${s}`} to={`/season/${y}/${s}`} className="hub-card">{s.charAt(0).toUpperCase()+s.slice(1)} {y} Anime</Link>)}
            </div>
          </section>
        ))}
      </main>
      <Footer /><BottomNavBar />
    </>
  );
};

export const SeasonPage = () => {
  const { year, season } = useParams();
  const { finishLoading } = usePageLoader();
  const s = (season||"").toLowerCase();
  const valid = /^\d{4}$/.test(year) && SEASONS.includes(s);
  const cap = s.charAt(0).toUpperCase()+s.slice(1);
  const canonical = `https://animeregistry.com/season/${year}/${s}`;
  const [items,setItems]=useState([]);
  const [loading,setLoading]=useState(true);
  const [selected,setSelected]=useState(null);
  const [open,setOpen]=useState(false);

  usePageMeta(
    `${cap} ${year} Anime — New & Seasonal Anime | AnimeRegistry`,
    `Explore ${cap} ${year} anime on AnimeRegistry. See the full ${cap.toLowerCase()} ${year} lineup with episodes, genres, studios, ratings and trailers.`,
    { canonical, robots: valid ? "index, follow": "noindex, follow"}
  );

  useEffect(()=>{
    if(!valid){ setLoading(false); finishLoading(); return;}
    let cancelled=false;
    (async()=>{
      try{
        const r = await api.post(`${API}/api/anime/advanced-search`, { season: s.toUpperCase(), seasonYear: parseInt(year,10), page:1, perPage:24 });
        if(!cancelled) setItems(r.data?.data?.items || []);
      }catch{} finally{ if(!cancelled){ setLoading(false); finishLoading(); }}
    })();
    return ()=>{cancelled=true;};
  },[year, s, valid, finishLoading]);

  if(!valid){
    return (
      <>
        <Header />
        <main className="entity-hub"><h1>Invalid season</h1><Link to="/seasons">Browse Seasons</Link></main>
        <Footer /><BottomNavBar />
      </>
    );
  }

  const bc={ "@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[
    { "@type":"ListItem", position:1, name:"Home", item:"https://animeregistry.com/"},
    { "@type":"ListItem", position:2, name:"Seasons", item:"https://animeregistry.com/seasons"},
    { "@type":"ListItem", position:3, name:`${cap} ${year}`, item:canonical},
  ]};

  return (
    <>
      <Header />
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(bc)}}/>
      <main className="entity-page">
        <nav className="ap-breadcrumbs"><Link to="/">Home</Link> › <Link to="/seasons">Seasons</Link> › <span>{cap} {year}</span></nav>
        <h1>{cap} {year} Anime</h1>
        <p>Discover the complete {cap.toLowerCase()} {year} anime season. Browse by genre and studio, or explore <Link to="/genres" className="ap-link">genres</Link> and <Link to="/studios" className="ap-link">studios</Link>.</p>
        {loading ? <div className="spinner"/> : items.length ? (
          <div className="entity-grid">
            {items.map((a,i)=> <div key={a.id} onClick={()=>{setSelected(a);setOpen(true);}} style={{cursor:"pointer"}}><AnimeCardUI anime={a} index={i} isGrid/></div>)}
          </div>
        ) : <p>No titles found for {cap} {year}. Try <Link to="/advance">browsing the catalog</Link>.</p>}
      </main>
      {open && <Modal isOpen={open} onClose={()=>setOpen(false)} anime={selected} />}
      <Footer /><BottomNavBar />
    </>
  );
};
