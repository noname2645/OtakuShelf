#!/usr/bin/env node
/**
 * Prerender: generate per-route static HTML files so each public URL
 * serves crawlable meta (title, desc, canonical, og, twitter, robots)
 * without requiring JS execution. Cloudflare Pages will serve these
 * static files before the SPA fallback `/* /index.html 200`.
 *
 * Run after `vite build` (dist/ already exists).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from "fs";
import { resolve, dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(__dirname, "../dist");
const INDEX_HTML = join(DIST, "index.html");

const SITE_URL = "https://animeregistry.com";
const OG_IMAGE = `${SITE_URL}/og-image.png`;

// Must stay in sync with src/seoConfig.js
const ROUTES = {
  "/": {
    title: "AnimeRegistry — Anime List & Tracker | Watchlist, Ratings, Stats",
    description: "Create your free anime list and track every series you watch. Rate anime, write reviews, earn badges, and import your MyAnimeList library today.",
    canonical: `${SITE_URL}/`,
    robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    ogType: "website",
  },
  "/advance": {
    title: "Browse Anime Catalog — Advanced Search & Filters | AnimeRegistry",
    description: "Browse the AnimeRegistry catalog. Filter by genre, season, year, score, format and airing status to find your next favorite anime. Discover trending, top-rated and upcoming titles.",
    canonical: `${SITE_URL}/advance`,
    robots: "index, follow, max-image-preview:large",
    ogType: "website",
  },
  "/ai": {
    title: "OtakuAI — Your Anime Companion & Recommendation Chat | AnimeRegistry",
    description: "Chat with OtakuAI, your personal anime companion. Get instant recommendations, discover hidden gems, and find your next binge-worthy series based on your watchlist.",
    canonical: `${SITE_URL}/ai`,
    robots: "index, follow",
    ogType: "website",
  },
  "/about": {
    title: "About AnimeRegistry — Our Mission & Story",
    description: "AnimeRegistry is a free anime list and anime tracker built by fans, for fans. Learn about our mission to build a cleaner, faster and more rewarding way to track and discover anime.",
    canonical: `${SITE_URL}/about`,
    robots: "index, follow",
    ogType: "article",
  },
  "/privacy": {
    title: "Privacy Policy — How AnimeRegistry Protects Your Data",
    description: "How AnimeRegistry collects, uses and protects your personal data. Read about your account information, cookies, third-party services and your privacy rights.",
    canonical: `${SITE_URL}/privacy`,
    robots: "index, follow",
    ogType: "article",
  },
  "/terms": {
    title: "Terms & Conditions — AnimeRegistry",
    description: "The terms and conditions that govern your use of AnimeRegistry, including account rules, acceptable use, intellectual property and liability.",
    canonical: `${SITE_URL}/terms`,
    robots: "index, follow",
    ogType: "article",
  },
  "/contact": {
    title: "Contact Us — Get in Touch with AnimeRegistry",
    description: "Get in touch with the AnimeRegistry team. Report bugs, request features, or ask questions about your anime list account. We usually reply within 2–3 business days.",
    canonical: `${SITE_URL}/contact`,
    robots: "index, follow",
    ogType: "website",
  },
  "/cookie-policy": {
    title: "Cookie Policy — How AnimeRegistry Uses Cookies",
    description: "How AnimeRegistry uses cookies and browser storage, what they are used for, and how you can manage or clear them. Learn about authentication, preferences and performance caching.",
    canonical: `${SITE_URL}/cookie-policy`,
    robots: "index, follow",
    ogType: "article",
  },
  "/login": {
    title: "Login — Sign in to Your Anime List | AnimeRegistry",
    description: "Sign in to your AnimeRegistry account to manage your anime list, track episodes, and earn badges. Secure login with email or Google.",
    canonical: `${SITE_URL}/login`,
    robots: "noindex, follow",
    ogType: "website",
  },
  "/register": {
    title: "Create Your Free Anime List — Join AnimeRegistry Today",
    description: "Create your free AnimeRegistry account and start tracking anime today. Build your watchlist, log progress, rate shows and import your MyAnimeList library.",
    canonical: `${SITE_URL}/register`,
    robots: "noindex, follow",
    ogType: "website",
  },
  "/genres": {
    title: "Anime by Genre — Browse All Genres | AnimeRegistry",
    description: "Browse anime by genre on AnimeRegistry — Action, Romance, Fantasy, Comedy, Isekai and more. Find your next favorite anime by the genres you love.",
    canonical: `${SITE_URL}/genres`,
    robots: "index, follow",
    ogType: "website",
  },
  "/genre/action": {
    title: "Action Anime — Best Action Anime to Watch | AnimeRegistry",
    description: "Discover the best Action anime on AnimeRegistry. Browse top action titles, ratings, episodes, studios and watchlists.",
    canonical: `${SITE_URL}/genre/action`,
    robots: "index, follow",
    ogType: "website",
  },
  "/studios": {
    title: "Anime by Studio — Browse MAPPA, ufotable, Kyoto Animation & More | AnimeRegistry",
    description: "Browse anime by studio on AnimeRegistry — MAPPA, ufotable, Kyoto Animation, Madhouse, Bones and more.",
    canonical: `${SITE_URL}/studios`,
    robots: "index, follow",
    ogType: "website",
  },
  "/seasons": {
    title: "Seasonal Anime — Winter, Spring, Summer, Fall by Year | AnimeRegistry",
    description: "Browse seasonal anime on AnimeRegistry — Winter, Spring, Summer and Fall lineups by year.",
    canonical: `${SITE_URL}/seasons`,
    robots: "index, follow",
    ogType: "website",
  },
};

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function breadcrumbJsonLd(canonical, title) {
  if (canonical === `${SITE_URL}/`) return "";
  const label = title.split("—")[0].split("|")[0].trim() || title;
  const json = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
      { "@type": "ListItem", "position": 2, "name": label, "item": canonical },
    ],
  };
  return `\n  <script type="application/ld+json">${JSON.stringify(json)}<\/script>`;
}

function patchHtml(base, meta) {
  let html = base;
  // Google site-names spec: WebSite structured data MUST only appear on homepage.
  // Strip it from every prerendered inner page so Google doesn't see conflicting signals.
  if (meta.canonical !== `${SITE_URL}/`) {
    html = html.replace(/<!-- ── Structured Data: WebSite[^>]*-->[\s\S]*?<script type="application\/ld\+json">[\s\S]*?"@type"\s*:\s*"WebSite"[\s\S]*?<\/script>\s*/g, "");
    // fallback: if comment was missing, still strip the WebSite JSON-LD block itself
    html = html.replace(/<script type="application\/ld\+json">[\s\S]*?"@type"\s*:\s*"WebSite"[\s\S]*?<\/script>\s*/g, "");
  }
  // title
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(meta.title)}</title>`);
  // meta description
  html = html.replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escapeHtml(meta.description)}" />`);
  if (!html.includes('name="description"')) {
    html = html.replace("</head>", `  <meta name="description" content="${escapeHtml(meta.description)}" />\n</head>`);
  }
  // robots
  html = html.replace(/<meta name="robots" content="[^"]*" \/>/, `<meta name="robots" content="${escapeHtml(meta.robots)}" />`);
  // canonical
  html = html.replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${escapeHtml(meta.canonical)}" />`);
  // og:title
  html = html.replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${escapeHtml(meta.title)}" />`);
  // og:description
  html = html.replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${escapeHtml(meta.description)}" />`);
  // og:url
  html = html.replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${escapeHtml(meta.canonical)}" />`);
  // og:type
  html = html.replace(/<meta property="og:type" content="[^"]*" \/>/, `<meta property="og:type" content="${escapeHtml(meta.ogType)}" />`);
  // og:image stays same, twitter:title/desc
  html = html.replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`);
  html = html.replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`);
  html = html.replace(/<meta name="twitter:image" content="[^"]*" \/>/, `<meta name="twitter:image" content="${escapeHtml(OG_IMAGE)}" />`);
  // inject BreadcrumbList for non-home pages
  if (meta.canonical !== `${SITE_URL}/`) {
    const bc = breadcrumbJsonLd(meta.canonical, meta.title);
    if (bc && !html.includes('"BreadcrumbList"')) {
      html = html.replace("</head>", `${bc}\n</head>`);
    }
  }
  return html;
}

if (!existsSync(INDEX_HTML)) {
  console.error(`[prerender] dist/index.html not found at ${INDEX_HTML} — run vite build first`);
  process.exit(1);
}

const base = readFileSync(INDEX_HTML, "utf8");

// Patch root index.html itself (ensure "/" meta is correct even before per-route files)
const rootMeta = ROUTES["/"];
const patchedRoot = patchHtml(base, rootMeta);
if (patchedRoot !== base) {
  writeFileSync(INDEX_HTML, patchedRoot, "utf8");
  console.log("[prerender] patched dist/index.html (/)");
}

// Generate per-route directory/index.html for every route except "/"
for (const [route, meta] of Object.entries(ROUTES)) {
  if (route === "/") continue;
  const dir = join(DIST, route.slice(1)); // "/about" -> dist/about
  mkdirSync(dir, { recursive: true });
  const out = join(dir, "index.html");
  const html = patchHtml(base, meta);
  writeFileSync(out, html, "utf8");
  console.log(`[prerender] ${route} -> ${out}`);
}

// Also create /home redirect shim (301 is handled by _redirects, but provide HTML fallback with canonical to /)
const homeHtml = patchHtml(base, {
  title: rootMeta.title,
  description: rootMeta.description,
  canonical: rootMeta.canonical,
  robots: rootMeta.robots,
  ogType: rootMeta.ogType,
});
const homeDir = join(DIST, "home");
mkdirSync(homeDir, { recursive: true });
writeFileSync(join(homeDir, "index.html"), homeHtml.replace("</head>", '  <meta http-equiv="refresh" content="0; url=/" />\n</head>'), "utf8");
console.log("[prerender] /home -> dist/home/index.html (with meta refresh fallback)");

console.log("[prerender] done");
