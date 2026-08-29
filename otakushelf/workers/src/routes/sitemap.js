import { Hono } from 'hono'
import { getRanking, filterAdult } from '../utils/malClient.js'

const router = new Hono()

const SITE = 'https://animeregistry.com'

// helper
function xmlUrl(loc, lastmod, changefreq, priority) {
  return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`
}
function xmlWrap(urls) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
}

// GET /sitemaps/anime.xml — top 200 anime by ranking, cached 6h
router.get('/anime.xml', async (c) => {
  const cache = c.env.CACHE
  const cacheKey = 'sitemap:anime'
  const cached = await cache?.get(cacheKey)
  if (cached) return c.text(cached, 200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=21600' })

  // fetch top anime across 3 ranking types to get diverse 200
  const rankings = ['all', 'bypopularity', 'favorite', 'airing', 'upcoming', 'movie']
  const ids = new Map()
  const today = new Date().toISOString().slice(0, 10)

  const results = await Promise.allSettled(
    rankings.map(rt => getRanking(c.env, { rankingType: rt, limit: 50 }))
  )
  for (const r of results) {
    if (r.status !== 'fulfilled') continue
    for (const a of filterAdult(r.value.items || [])) {
      if (!a?.id || ids.has(a.id)) continue
      // threshold: must have description and not adult
      if (!a.description || a.description.replace(/<[^>]*>/g,'').trim().length < 40) continue
      ids.set(a.id, a)
      if (ids.size >= 250) break
    }
    if (ids.size >= 250) break
  }
  const urls = [...ids.keys()].slice(0, 200).map(id => xmlUrl(`${SITE}/anime/${id}`, today, 'weekly', '0.8'))
  const xml = xmlWrap(urls)
  await cache?.put(cacheKey, xml, { expirationTtl: 21600 })
  return c.text(xml, 200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=21600' })
})

// GET /sitemaps/genres.xml
router.get('/genres.xml', async (c) => {
  const genres = ["action","adventure","comedy","drama","fantasy","horror","mystery","romance","sci-fi","slice-of-life","sports","supernatural","suspense","thriller","isekai","psychological"]
  const today = new Date().toISOString().slice(0,10)
  const urls = [
    xmlUrl(`${SITE}/genres`, today, 'weekly', '0.7'),
    ...genres.map(g => xmlUrl(`${SITE}/genre/${g}`, today, 'weekly', '0.6'))
  ]
  return c.text(xmlWrap(urls), 200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=86400' })
})

// GET /sitemaps/studios.xml
router.get('/studios.xml', async (c) => {
  const studios = ["mappa","ufotable","kyoto-animation","madhouse","bones","wit-studio","a-1-pictures","cloverworks","trigger","studio-ghibli"]
  const today = new Date().toISOString().slice(0,10)
  const urls = [
    xmlUrl(`${SITE}/studios`, today, 'weekly', '0.6'),
    ...studios.map(s => xmlUrl(`${SITE}/studio/${s}`, today, 'weekly', '0.5'))
  ]
  return c.text(xmlWrap(urls), 200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=86400' })
})

// GET /sitemaps/seasons.xml — current year ±2
router.get('/seasons.xml', async (c) => {
  const year = new Date().getFullYear()
  const years = [year+1, year, year-1, year-2]
  const seasons = ['winter','spring','summer','fall']
  const today = new Date().toISOString().slice(0,10)
  const urls = [
    xmlUrl(`${SITE}/seasons`, today, 'weekly', '0.6'),
    ...years.flatMap(y => seasons.map(s => xmlUrl(`${SITE}/season/${y}/${s}`, today, 'weekly', '0.5')))
  ]
  return c.text(xmlWrap(urls), 200, { 'Content-Type': 'application/xml; charset=utf-8' })
})

// GET /sitemaps/index.xml — sitemap index listing all
router.get('/index.xml', async (c) => {
  const today = new Date().toISOString().slice(0,10)
  const sitemaps = [
    `${SITE}/sitemap.xml`,
    `${SITE}/sitemaps/anime.xml`,
    `${SITE}/sitemaps/genres.xml`,
    `${SITE}/sitemaps/studios.xml`,
    `${SITE}/sitemaps/seasons.xml`,
  ]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemaps.map(s => `  <sitemap><loc>${s}</loc><lastmod>${today}</lastmod></sitemap>`).join('\n')}\n</sitemapindex>`
  return c.text(xml, 200, { 'Content-Type': 'application/xml; charset=utf-8' })
})

export default router
