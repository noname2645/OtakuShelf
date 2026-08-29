/**
 * Central SEO configuration — single source of truth for titles, descriptions
 * and indexing rules. Used by both client-side `usePageMeta` and the
 * build-time prerender script.
 */
export const SITE_URL = "https://animeregistry.com";
export const SITE_NAME = "AnimeRegistry";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;

export const SEO = {
  "/": {
    title: "AnimeRegistry — Anime List & Tracker | Watchlist, Ratings, Stats",
    description:
      "Create your free anime list and track every series you watch. Rate anime, write reviews, earn badges, and import your MyAnimeList library today.",
    canonical: `${SITE_URL}/`,
    robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    приоритy: 1.0,
    changefreq: "daily",
    sitemap: true,
    ogType: "website",
  },
  "/advance": {
    title: "Browse Anime Catalog — Advanced Search & Filters | AnimeRegistry",
    description:
      "Browse the AnimeRegistry catalog. Filter by genre, season, year, score, format and airing status to find your next favorite anime. Discover trending, top-rated and upcoming titles.",
    canonical: `${SITE_URL}/advance`,
    robots: "index, follow, max-image-preview:large",
    priority: 0.85,
    changefreq: "weekly",
    sitemap: true,
    ogType: "website",
  },
  "/ai": {
    title: "OtakuAI — Your Anime Companion & Recommendation Chat | AnimeRegistry",
    description:
      "Chat with OtakuAI, your personal anime companion. Get instant recommendations, discover hidden gems, and find your next binge-worthy series based on your watchlist.",
    canonical: `${SITE_URL}/ai`,
    robots: "index, follow",
    priority: 0.6,
    changefreq: "weekly",
    sitemap: true,
    ogType: "website",
  },
  "/about": {
    title: "About AnimeRegistry — Our Mission & Story",
    description:
      "AnimeRegistry is a free anime list and anime tracker built by fans, for fans. Learn about our mission to build a cleaner, faster and more rewarding way to track and discover anime.",
    canonical: `${SITE_URL}/about`,
    robots: "index, follow",
    priority: 0.5,
    changefreq: "monthly",
    sitemap: true,
    ogType: "article",
  },
  "/privacy": {
    title: "Privacy Policy — How AnimeRegistry Protects Your Data",
    description:
      "How AnimeRegistry collects, uses and protects your personal data. Read about your account information, cookies, third-party services and your privacy rights.",
    canonical: `${SITE_URL}/privacy`,
    robots: "index, follow",
    priority: 0.3,
    changefreq: "yearly",
    sitemap: true,
    ogType: "article",
  },
  "/terms": {
    title: "Terms & Conditions — AnimeRegistry",
    description:
      "The terms and conditions that govern your use of AnimeRegistry, including account rules, acceptable use, intellectual property and liability.",
    canonical: `${SITE_URL}/terms`,
    robots: "index, follow",
    priority: 0.3,
    changefreq: "yearly",
    sitemap: true,
    ogType: "article",
  },
  "/contact": {
    title: "Contact Us — Get in Touch with AnimeRegistry",
    description:
      "Get in touch with the AnimeRegistry team. Report bugs, request features, or ask questions about your anime list account. We usually reply within 2–3 business days.",
    canonical: `${SITE_URL}/contact`,
    robots: "index, follow",
    priority: 0.3,
    changefreq: "yearly",
    sitemap: true,
    ogType: "website",
  },
  "/cookie-policy": {
    title: "Cookie Policy — How AnimeRegistry Uses Cookies",
    description:
      "How AnimeRegistry uses cookies and browser storage, what they are used for, and how you can manage or clear them. Learn about authentication, preferences and performance caching.",
    canonical: `${SITE_URL}/cookie-policy`,
    robots: "index, follow",
    priority: 0.3,
    changefreq: "yearly",
    sitemap: true,
    ogType: "article",
  },
  "/login": {
    title: "Login — Sign in to Your Anime List | AnimeRegistry",
    description:
      "Sign in to your AnimeRegistry account to manage your anime list, track episodes, and earn badges. Secure login with email or Google.",
    canonical: `${SITE_URL}/login`,
    robots: "noindex, follow",
    priority: 0.2,
    changefreq: "monthly",
    sitemap: false,
    ogType: "website",
  },
  "/register": {
    title: "Create Your Free Anime List — Join AnimeRegistry Today",
    description:
      "Create your free AnimeRegistry account and start tracking anime today. Build your watchlist, log progress, rate shows and import your MyAnimeList library.",
    canonical: `${SITE_URL}/register`,
    robots: "noindex, follow",
    priority: 0.2,
    changefreq: "monthly",
    sitemap: false,
    ogType: "website",
  },
  // Private / user-specific — never indexed, never in sitemap
  "/list": {
    title: "My Anime List — Watching, Completed, Planned & Dropped | AnimeRegistry",
    description: "Manage your personal anime list — track watching, completed, planned and dropped series, rate anime and log episode progress.",
    canonical: `${SITE_URL}/list`,
    robots: "noindex, nofollow",
    sitemap: false,
    ogType: "website",
  },
  "/profile": {
    title: "My Profile — Anime Stats & Badges | AnimeRegistry",
    description: "View your anime statistics, genre breakdown, watch history and earned badges on AnimeRegistry.",
    canonical: `${SITE_URL}/profile`,
    robots: "noindex, nofollow",
    sitemap: false,
    ogType: "profile",
  },
  "/settings": {
    title: "Settings — Manage Your Account | AnimeRegistry",
    description: "Manage your AnimeRegistry account settings.",
    canonical: `${SITE_URL}/settings`,
    robots: "noindex, nofollow",
    sitemap: false,
  },
  "/forgot-password": {
    title: "Forgot Password — Reset Your Account | AnimeRegistry",
    description: "Reset your AnimeRegistry password.",
    canonical: `${SITE_URL}/forgot-password`,
    robots: "noindex, nofollow",
    sitemap: false,
  },
  "/reset-password": {
    title: "Reset Password | AnimeRegistry",
    description: "Reset your AnimeRegistry password.",
    canonical: `${SITE_URL}/reset-password`,
    robots: "noindex, nofollow",
    sitemap: false,
  },
};

export function getSEOForPath(pathname) {
  // strip trailing slash (except root), strip query/hash, lowercase
  let p = pathname.split("?")[0].split("#")[0];
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  p = p.toLowerCase();
  // profile-screen with param → treat as private
  if (p.startsWith("/profile-screen")) {
    return { ...SEO["/profile"], canonical: `${SITE_URL}${p}` };
  }
  if (p.startsWith("/auth/")) {
    return { title: "Authentication | AnimeRegistry", description: "AnimeRegistry authentication.", canonical: `${SITE_URL}${p}`, robots: "noindex, nofollow", sitemap: false };
  }
  return SEO[p] || null;
}
