import { Hono } from 'hono'
import { success, error } from '../utils/response.js'
import {
  searchAnime,
  getAnime,
  getRanking,
  getSeasonal,
  getYouTubeTrailer,
  filterAdult,
} from '../utils/malClient.js'

const router = new Hono()

// ── GET /api/anime/anime-sections ────────────────────────────────────────────
router.get('/anime-sections', async (c) => {
  const cache = c.env.CACHE
  const cacheKey = 'anime-sections-v3'
  const cached = await cache?.get(cacheKey, 'json')
  if (cached) return success(c, 'Cached anime sections', cached)

  // Map each curated section to a MAL ranking type. MAL has no trailer field
  // and no weekly-trending endpoint, so sections are driven by ranking type.
  // "trending" uses the currently-airing ranking (offset past the top-airing
  // tier) to reflect shows people are watching right now.
  const sections = {
    topAiring: { rankingType: 'airing' },
    trending: { rankingType: 'airing', offset: 10 },
    mostWatched: { rankingType: 'favorite' },
    topRated: { rankingType: 'all' },
    topMovies: { rankingType: 'movie' },
    upcoming: { rankingType: 'upcoming' },
  }

  const results = await Promise.allSettled(
    Object.entries(sections).map(async ([key, { rankingType, offset = 0 }]) => {
      try {
        const { items } = await getRanking(c.env, { rankingType, limit: 10, offset })
        return { key, media: filterAdult(items) }
      } catch (e) {
        console.error(`MAL ${key}: ${e.message}`)
        return { key, media: [] }
      }
    })
  )

  const out = {}
  for (const result of results) {
    if (result.status === 'fulfilled') {
      out[result.value.key] = result.value.media
    }
  }

  const hasData = Object.values(out).some(arr => arr?.length > 0)
  if (hasData) {
    await cache?.put(cacheKey, JSON.stringify(out), { expirationTtl: 86400 })
  }

  return success(c, 'Anime sections fetched', out)
})

// ── GET /api/anime/search ────────────────────────────────────────────────────
router.get('/search', async (c) => {
  const q = c.req.query('q')
  const limit = parseInt(c.req.query('limit') || '20')

  if (!q) return error(c, 'Search query is required', 400)

  const cacheKey = `search:${q.toLowerCase()}`
  const cache = c.env.CACHE
  const cached = await cache?.get(cacheKey, 'json')
  if (cached) return success(c, 'Search results (cached)', cached)

  const { items } = await searchAnime(c.env, { q, limit })
  const results = filterAdult(items)

  await cache?.put(cacheKey, JSON.stringify(results), { expirationTtl: 300 })

  return success(c, 'Search results', results)
})

// ── GET /api/anime/anime/:id ─────────────────────────────────────────────────
router.get('/anime/:id', async (c) => {
  const id = c.req.param('id')
  const cacheKey = `anime:${id}`
  const cache = c.env.CACHE
  const cached = await cache?.get(cacheKey, 'json')
  if (cached) return success(c, 'Anime details (cached)', cached)

  const idNum = parseInt(id, 10)
  if (isNaN(idNum)) return error(c, 'Invalid anime ID', 400)

  let anime
  try {
    anime = await getAnime(c.env, idNum)
  } catch (e) {
    if (e.message?.includes('MAL error: 404')) return error(c, 'Anime not found', 404)
    throw e
  }
  if (!anime) return error(c, 'Anime not found', 404)

  // Resolve a trailer from the YouTube Data API (cached in KV).
  anime.trailer = await getYouTubeTrailer(c.env, cache, anime)

  await cache?.put(cacheKey, JSON.stringify(anime), { expirationTtl: 3600 })

  return success(c, 'Anime details', anime)
})

// ── POST /api/anime/related ──────────────────────────────────────────────────
router.post('/related', async (c) => {
  const { id } = await c.req.json()
  if (!id) return error(c, 'Anime ID is required', 400)

  const cacheKey = `related:${id}`
  const cache = c.env.CACHE
  const cached = await cache?.get(cacheKey, 'json')
  if (cached) return success(c, 'Related anime (cached)', cached)

  const anime = await getAnime(c.env, parseInt(id, 10))
  const edges = (anime?.related || [])
    .filter(r => r.node?.id && !r.node.isAdult)
    .map(r => ({ relationType: r.relationType, node: r.node }))

  await cache?.put(cacheKey, JSON.stringify(edges), { expirationTtl: 3600 })

  return success(c, 'Related anime', edges)
})

// ── POST /api/anime/advanced-search ──────────────────────────────────────────
router.post('/advanced-search', async (c) => {
  const {
    search, genres, genre_in, format_in, status_in,
    season, seasonYear, averageScore_greater, page = 1, perPage = 20,
  } = await c.req.json()

  const cacheParts = [search || '', (genres || genre_in || []).sort().join(','), (format_in || []).sort().join(','), (status_in || []).sort().join(','), season || '', seasonYear || '', averageScore_greater || '', page]
  const cacheKey = `advsearch:${cacheParts.join('|')}`
  const cache = c.env.CACHE
  const cached = await cache?.get(cacheKey, 'json')
  if (cached) return success(c, 'Advanced search results (cached)', cached)

  // MAL's search endpoint has no genre/format/season/score filters, so fetch a
  // reasonably large pool from the closest MAL endpoint, then filter server-side.
  const poolLimit = Math.max(perPage * 3, 50)
  const offset = Math.max(0, (page - 1) * perPage)

  let pool
  let malHasNext
  if (search) {
    const r = await searchAnime(c.env, { q: search, limit: poolLimit, offset })
    pool = r.items
    malHasNext = r.hasNext
  } else if (season && seasonYear) {
    const r = await getSeasonal(c.env, { year: seasonYear, season: season.toLowerCase(), limit: poolLimit, offset })
    pool = r.items
    malHasNext = r.hasNext
  } else {
    const r = await getRanking(c.env, { rankingType: 'bypopularity', limit: poolLimit, offset })
    pool = r.items
    malHasNext = r.hasNext
  }

  const wantFormats = (format_in || [])
  const wantStatus = (status_in || [])
  const wantGenres = new Set((genres || genre_in || []))
  const minScore = averageScore_greater ? parseInt(averageScore_greater, 10) : 0

  const filtered = filterAdult(pool).filter(a => {
    if (wantFormats.length > 0 && !wantFormats.includes(a.format)) return false
    if (wantStatus.length > 0 && !wantStatus.includes(a.status)) return false
    if (wantGenres.size > 0 && !a.genres.some(g => wantGenres.has(g))) return false
    if (minScore > 0 && (!a.averageScore || a.averageScore < minScore)) return false
    return true
  })

  const items = filtered.slice(0, perPage)
  const result = {
    items,
    pageInfo: {
      total: items.length,
      currentPage: page,
      lastPage: malHasNext ? page + 1 : page,
      hasNextPage: malHasNext && filtered.length > perPage,
      perPage,
    },
  }

  await cache?.put(cacheKey, JSON.stringify(result), { expirationTtl: 300 })

  return success(c, 'Advanced search results', result)
})

// ── GET /api/anime/hero-trailers ─────────────────────────────────────────────
// Hero picks are drawn from several MAL ranking types (diverse eras/formats),
// then each pick gets a real trailer id resolved from the YouTube Data API.
const HERO_RANKINGS = {
  current: { rankingType: 'bypopularity' },
  golden: { rankingType: 'all' },
  millen: { rankingType: 'favorite' },
  movie: { rankingType: 'movie' },
  upcoming: { rankingType: 'upcoming' },
}

const HERO_LABELS = {
  current: 'Modern Era',
  golden: 'All-Time Classics',
  millen: 'Fan Favorites',
  movie: 'Movies',
  upcoming: 'Upcoming',
}

const HERO_ORDER = ['current', 'golden', 'current', 'millen', 'upcoming', 'movie']

function buildHeroPlaylist(eraData) {
  const eraMap = {}
  for (const [era, items] of Object.entries(eraData)) {
    eraMap[era] = items
  }
  const interleaved = []
  let idx = 0
  while (interleaved.length < 12) {
    const era = HERO_ORDER[idx % HERO_ORDER.length]
    const pool = eraMap[era]
    if (pool && pool.length > 0) {
      const item = pool.shift()
      if (item) {
        interleaved.push({ ...item, _era: era, _eraLabel: HERO_LABELS[era] })
      }
    }
    idx++
    if (Object.values(eraMap).every(p => p.length === 0)) break
  }
  return interleaved
}

router.get('/hero-trailers', async (c) => {
  const cache = c.env.CACHE
  const cacheKey = 'hero-trailers'
  const cached = await cache?.get(cacheKey, 'json')

  if (cached) {
    return success(c, 'Hero trailers fetched', cached)
  }

  const results = await Promise.allSettled(
    Object.entries(HERO_RANKINGS).map(async ([era, { rankingType }]) => {
      const { items } = await getRanking(c.env, { rankingType, limit: 10 })
      return { era, media: filterAdult(items) }
    })
  )

  const eraData = {}
  for (const result of results) {
    if (result.status === 'fulfilled') {
      eraData[result.value.era] = result.value.media
    }
  }

  // Resolve YouTube trailers for the interleaved picks.
  const playlist = buildHeroPlaylist(eraData)
  await Promise.all(
    playlist.map(async (item) => {
      item.trailer = await getYouTubeTrailer(c.env, cache, item)
    })
  )

  await cache?.put(cacheKey, JSON.stringify(playlist), { expirationTtl: 21600 })

  return success(c, 'Hero trailers fetched', playlist)
})

export default router