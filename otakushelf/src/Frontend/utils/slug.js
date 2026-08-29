/**
 * SEO slug helpers — single source for URL generation and parsing.
 * Must be framework-agnostic (used by React and prerender script).
 */
export function slugify(str) {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 80);
}

export function animeSlug(titleObjOrString) {
  const raw = typeof titleObjOrString === "string"
    ? titleObjOrString
    : (titleObjOrString?.english || titleObjOrString?.romaji || titleObjOrString?.native || "");
  return slugify(raw);
}

export function animeUrl(id, title) {
  const slug = animeSlug(title);
  return slug ? `/anime/${id}/${slug}` : `/anime/${id}`;
}
export function animeCanonical(id) {
  // canonical is always without slug to avoid duplicates
  return `https://animeregistry.com/anime/${id}`;
}

// Genre slugs are normalized lower-hyphen. Must match MAL genre names.
export const GENRES = [
  "Action","Adventure","Avant Garde","Award Winning","Boys Love","Comedy","Drama","Ecchi",
  "Fantasy","Girls Love","Gourmet","Horror","Mystery","Romance","Sci-Fi","Slice of Life",
  "Sports","Supernatural","Suspense","Thriller",
  // extra themes that MAL uses as genres/themes but useful for SEO
  "Isekai","Mecha","Music","Military","Historical","School","Psychological",
];

export function genreSlug(name) { return slugify(name); }
export function genreUrl(name) { return `/genre/${genreSlug(name)}`; }
export function genreLabel(slug) {
  const hit = GENRES.find(g => genreSlug(g) === slug);
  return hit || slug.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

// Studios — curated from MAL ranking (scalable: server will validate existence)
export const STUDIOS = [
  "MAPPA","ufotable","Kyoto Animation","Madhouse","Bones","Wit Studio",
  "A-1 Pictures","CloverWorks","Trigger","Sunrise","J.C.Staff","Production I.G",
  "Studio Ghibli","Pierrot","Toei Animation","Shaft","Aniplex","Doga Kobo",
];

export function studioSlug(name) { return slugify(name); }
export function studioUrl(name) { return `/studio/${studioSlug(name)}`; }
export function studioLabel(slug) {
  const hit = STUDIOS.find(s => studioSlug(s) === slug);
  return hit || slug.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

export const SEASONS = ["winter","spring","summer","fall"];
export function seasonUrl(year, season) { return `/season/${year}/${season.toLowerCase()}`; }
export function seasonLabel(year, season) {
  const cap = season.charAt(0).toUpperCase() + season.slice(1).toLowerCase();
  return `${cap} ${year}`;
}
