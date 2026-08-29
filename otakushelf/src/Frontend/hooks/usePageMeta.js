import { useEffect } from 'react';

const DEFAULT_TITLE = "AnimeRegistry — Anime List & Tracker | Watchlist, Ratings, Stats";
const DEFAULT_DESCRIPTION =
  "Create your free anime list and track every series you watch. Rate anime, write reviews, earn badges, and import your MyAnimeList library today.";
const DEFAULT_CANONICAL = "https://animeregistry.com/";
const DEFAULT_OG_IMAGE = "https://animeregistry.com/og-image.png";

function upsertMetaByName(name, content) {
  if (!content) return null;
  let el = document.querySelector(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("name", name);
    document.head.appendChild(el);
  }
  const prev = el.getAttribute("content") || "";
  el.setAttribute("content", content);
  return prev;
}
function upsertMetaByProperty(prop, content) {
  if (!content) return null;
  let el = document.querySelector(`meta[property="${prop}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("property", prop);
    document.head.appendChild(el);
  }
  const prev = el.getAttribute("content") || "";
  el.setAttribute("content", content);
  return prev;
}
function upsertLinkCanonical(href) {
  if (!href) return null;
  let el = document.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  const prev = el.getAttribute("href") || "";
  el.setAttribute("href", href);
  return prev;
}

/**
 * Sets per-page SEO tags for SPA routing: title, description, canonical,
 * og:title, og:description, og:url, og:type, og:image, twitter:title/desc/image,
 * and robots. Restores previous values on unmount.
 *
 * @param {string} title
 * @param {string} description
 * @param {object} opts - { canonical, ogUrl, ogType, ogImage, twitterTitle, twitterDescription, robots }
 */
export default function usePageMeta(title, description, opts = {}) {
  useEffect(() => {
    const prevTitle = document.title;

    const descEl = document.querySelector('meta[name="description"]');
    const ogTitleEl = document.querySelector('meta[property="og:title"]');
    const ogDescEl = document.querySelector('meta[property="og:description"]');
    const ogUrlEl = document.querySelector('meta[property="og:url"]');
    const ogTypeEl = document.querySelector('meta[property="og:type"]');
    const ogImageEl = document.querySelector('meta[property="og:image"]');
    const twitterTitleEl = document.querySelector('meta[name="twitter:title"]');
    const twitterDescEl = document.querySelector('meta[name="twitter:description"]');
    const twitterImageEl = document.querySelector('meta[name="twitter:image"]');
    const robotsEl = document.querySelector('meta[name="robots"]');
    const canonicalEl = document.querySelector('link[rel="canonical"]');

    const prevDesc = descEl?.getAttribute("content") || "";
    const prevOgTitle = ogTitleEl?.getAttribute("content") || "";
    const prevOgDesc = ogDescEl?.getAttribute("content") || "";
    const prevOgUrl = ogUrlEl?.getAttribute("content") || "";
    const prevOgType = ogTypeEl?.getAttribute("content") || "";
    const prevOgImage = ogImageEl?.getAttribute("content") || "";
    const prevTwitterTitle = twitterTitleEl?.getAttribute("content") || "";
    const prevTwitterDesc = twitterDescEl?.getAttribute("content") || "";
    const prevTwitterImage = twitterImageEl?.getAttribute("content") || "";
    const prevRobots = robotsEl?.getAttribute("content") || "";
    const prevCanonical = canonicalEl?.getAttribute("href") || "";

    const canonical = opts.canonical || null;
    const ogUrl = opts.ogUrl || canonical || null;
    const ogType = opts.ogType || null;
    const ogImage = opts.ogImage || null;
    const robots = opts.robots || null;
    const twitterTitle = opts.twitterTitle || title || null;
    const twitterDescription = opts.twitterDescription || description || null;
    const twitterImage = opts.twitterImage || ogImage || null;

    if (title) document.title = title;
    if (description && descEl) descEl.setAttribute("content", description);
    else if (description) upsertMetaByName("description", description);

    if (title && ogTitleEl) ogTitleEl.setAttribute("content", title);
    else if (title) upsertMetaByProperty("og:title", title);

    if (description && ogDescEl) ogDescEl.setAttribute("content", description);
    else if (description) upsertMetaByProperty("og:description", description);

    if (ogUrl) {
      if (ogUrlEl) ogUrlEl.setAttribute("content", ogUrl);
      else upsertMetaByProperty("og:url", ogUrl);
    }
    if (ogType) {
      if (ogTypeEl) ogTypeEl.setAttribute("content", ogType);
      else upsertMetaByProperty("og:type", ogType);
    }
    if (ogImage) {
      if (ogImageEl) ogImageEl.setAttribute("content", ogImage);
      else upsertMetaByProperty("og:image", ogImage);
      const ogImageSecure = document.querySelector('meta[property="og:image:secure_url"]');
      if (ogImageSecure) ogImageSecure.setAttribute("content", ogImage);
      else upsertMetaByProperty("og:image:secure_url", ogImage);
    }
    if (twitterTitle) {
      if (twitterTitleEl) twitterTitleEl.setAttribute("content", twitterTitle);
      else upsertMetaByName("twitter:title", twitterTitle);
    }
    if (twitterDescription) {
      if (twitterDescEl) twitterDescEl.setAttribute("content", twitterDescription);
      else upsertMetaByName("twitter:description", twitterDescription);
    }
    if (twitterImage) {
      if (twitterImageEl) twitterImageEl.setAttribute("content", twitterImage);
      else upsertMetaByName("twitter:image", twitterImage);
    }
    if (robots) {
      if (robotsEl) robotsEl.setAttribute("content", robots);
      else upsertMetaByName("robots", robots);
    }
    if (canonical) {
      if (canonicalEl) canonicalEl.setAttribute("href", canonical);
      else upsertLinkCanonical(canonical);
    }

    return () => {
      document.title = prevTitle;
      if (descEl) descEl.setAttribute("content", prevDesc);
      if (ogTitleEl) ogTitleEl.setAttribute("content", prevOgTitle);
      if (ogDescEl) ogDescEl.setAttribute("content", prevOgDesc);
      if (ogUrlEl) ogUrlEl.setAttribute("content", prevOgUrl);
      if (ogTypeEl) ogTypeEl.setAttribute("content", prevOgType);
      if (ogImageEl) ogImageEl.setAttribute("content", prevOgImage);
      if (twitterTitleEl) twitterTitleEl.setAttribute("content", prevTwitterTitle);
      if (twitterDescEl) twitterDescEl.setAttribute("content", prevTwitterDesc);
      if (twitterImageEl) twitterImageEl.setAttribute("content", prevTwitterImage);
      if (robotsEl) robotsEl.setAttribute("content", prevRobots);
      if (canonicalEl) canonicalEl.setAttribute("href", prevCanonical);
    };
  }, [title, description, opts.canonical, opts.ogUrl, opts.ogType, opts.ogImage, opts.robots, opts.twitterTitle, opts.twitterDescription, opts.twitterImage]);
}

export { DEFAULT_TITLE, DEFAULT_DESCRIPTION, DEFAULT_CANONICAL, DEFAULT_OG_IMAGE };
