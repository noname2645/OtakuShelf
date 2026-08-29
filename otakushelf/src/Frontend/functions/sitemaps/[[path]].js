/**
 * Cloudflare Pages Function: proxy /sitemaps/* to the API Worker.
 * This lets https://animeregistry.com/sitemaps/anime.xml serve dynamic,
 * MAL-driven sitemaps without build-time coupling.
 */
export async function onRequest(context) {
  const url = new URL(context.request.url);
  const apiBase = "https://animeregistry-api.rohitkarmokar732.workers.dev";
  const target = `${apiBase}${url.pathname}${url.search}`;
  const res = await fetch(target, {
    headers: { "Accept": "application/xml" },
    cf: { cacheTtl: 3600, cacheEverything: true },
  });
  // pass through
  const headers = new Headers(res.headers);
  headers.set("Cache-Control", "public, max-age=3600");
  headers.set("Access-Control-Allow-Origin", "*");
  return new Response(res.body, { status: res.status, headers });
}
