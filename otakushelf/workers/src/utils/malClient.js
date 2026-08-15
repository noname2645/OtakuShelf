// Official MyAnimeList API v2 client.
//
// AnimeRegistry treats MAL strictly as an external anime-metadata source:
//   - requests go through the backend with X-MAL-CLIENT-ID (never the browser)
//   - only the fields the app needs are requested
//   - list endpoints are paginated via limit/offset
//   - responses are cached responsibly in KV
//
// MAL has no trailer field, so trailers are resolved separately through the
// YouTube Data API (v3) and cached in KV.

const MAL_BASE = 'https://api.myanimelist.net/v2'

// Only the fields AnimeRegistry actually needs.
export const ANIME_FIELDS = [
  'id',
  'title',
  'main_picture',
  'alternative_titles',
  'start_date',
  'end_date',
  'synopsis',
  'mean',
  'rank',
  'popularity',
  'num_list_users',
  'num_scoring_users',
  'nsfw',
  'media_type',
  'status',
  'genres',
  'num_episodes',
  'start_season',
  'broadcast',
  'source',
  'average_episode_duration',
  'rating',
  'pictures',
  'background',
  'related_anime',
  'recommendations',
  'studios',
  'statistics',
].join(',')

const GENRE_FILTERS = ['Hentai']

function malHeaders(env) {
  return {
    'X-MAL-CLIENT-ID': env.MAL_CLIENT_ID,
    'Accept': 'application/json',
  }
}

// ── Low-level request ────────────────────────────────────────────────────────
export async function fetchMAL(env, path, params = {}) {
  if (!env.MAL_CLIENT_ID) throw new Error('MAL_CLIENT_ID is not configured')
  const url = new URL(`${MAL_BASE}${path}`)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, value)
    }
  }
  const res = await fetch(url.toString(), {
    headers: malHeaders(env),
    signal: AbortSignal.timeout(10000),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`MAL error: ${res.status} — ${text.slice(0, 200)}`)
  }
  return res.json()
}

// ── Shape mapping ────────────────────────────────────────────────────────────
const STATUS_MAP = {
  finished_airing: 'FINISHED',
  currently_airing: 'RELEASING',
  not_yet_aired: 'NOT_YET_RELEASED',
}

const FORMAT_MAP = {
  tv: 'TV',
  movie: 'MOVIE',
  ova: 'OVA',
  ona: 'ONA',
  special: 'SPECIAL',
  music: 'MUSIC',
  unknown: 'UNKNOWN',
}

function parseDate(str) {
  if (!str) return null
  const [year, month, day] = String(str).split('-').map(Number)
  if (!year || !month) return null
  return { year, month: month || null, day: day || null }
}

// Normalize a MAL anime object into the app's shared anime shape.
export function normalizeMALAnime(a) {
  if (!a) return null
  const start = parseDate(a.start_date)
  const end = parseDate(a.end_date)
  const season = a.start_season || null
  const large = a.main_picture?.large || null
  const medium = a.main_picture?.medium || null
  return {
    id: a.id,
    idMal: a.id,
    title: {
      romaji: a.title || null,
      english: a.alternative_titles?.en || null,
      native: a.alternative_titles?.ja || null,
    },
    coverImage: { extraLarge: large, large, medium },
    bannerImage: large,
    description: a.synopsis || null,
    episodes: typeof a.num_episodes === 'number' ? a.num_episodes : null,
    duration: a.average_episode_duration ? Math.round(a.average_episode_duration / 60) : null,
    averageScore: typeof a.mean === 'number' ? Math.round(a.mean * 10) : null,
    mean: a.mean || null,
    rank: a.rank || null,
    popularity: a.popularity || null,
    numListUsers: a.num_list_users || null,
    status: STATUS_MAP[a.status] || a.status || null,
    format: FORMAT_MAP[a.media_type] || a.media_type || null,
    genres: (a.genres || []).map(g => g.name),
    season: season?.season ? season.season.toUpperCase() : null,
    seasonYear: season?.year || start?.year || null,
    startDate: start,
    endDate: end,
    studios: (a.studios || []).map(s => s.name),
    source: a.source || null,
    rating: a.rating || null,
    trailer: null,
    isAdult: a.nsfw === 'black',
    related: (a.related_anime || []).map(r => ({
      relationType: r.relation_type,
      node: normalizeMALAnime(r.node),
    })),
    recommendations: (a.recommendations || []).slice(0, 5).map(r => ({
      node: normalizeMALAnime(r.node),
    })),
    statistics: a.statistics || null,
  }
}

export function filterAdult(list) {
  return (list || []).filter(a => {
    if (a.isAdult) return false
    return !(a.genres || []).some(g => GENRE_FILTERS.includes(g))
  })
}

function unwrapRanked(data) {
  return (data || []).map(item => item?.node || item)
}

// ── Endpoint helpers ─────────────────────────────────────────────────────────
// GET /v2/anime — text search
export async function searchAnime(env, { q, limit = 20, offset = 0, fields = ANIME_FIELDS }) {
  const data = await fetchMAL(env, '/anime', { q, limit, offset, fields })
  return { items: (data?.data || []).map(normalizeMALAnime), hasNext: (data?.data || []).length === limit }
}

// GET /v2/anime/{id}
export async function getAnime(env, id, fields = ANIME_FIELDS) {
  const data = await fetchMAL(env, `/anime/${id}`, { fields })
  return normalizeMALAnime(data)
}

// GET /v2/anime/ranking — ranking_type: all|airing|upcoming|tv|ova|movie|special|bypopularity|favorite
export async function getRanking(env, { rankingType, limit = 50, offset = 0, fields = ANIME_FIELDS }) {
  const data = await fetchMAL(env, '/anime/ranking', { ranking_type: rankingType, limit, offset, fields })
  return { items: unwrapRanked(data?.data || []).map(normalizeMALAnime), hasNext: (data?.data || []).length === limit }
}

// GET /v2/anime/season/{year}/{season} — season: winter|spring|summer|fall
export async function getSeasonal(env, { year, season, limit = 50, offset = 0, sort = 'anime_score', fields = ANIME_FIELDS }) {
  const data = await fetchMAL(env, `/anime/season/${year}/${season}`, { limit, offset, sort, fields })
  return { items: unwrapRanked(data?.data || []).map(normalizeMALAnime), hasNext: (data?.data || []).length === limit }
}

// ── YouTube trailer resolution ───────────────────────────────────────────────
// MAL has no trailer field. Search the YouTube Data API for "{title} trailer"
// and cache the resulting video id in KV so quota is used sparingly.
export async function getYouTubeTrailer(env, cache, anime) {
  const id = anime?.id
  if (!id) return null
  const cacheKey = `trailer:${id}`
  const cached = await cache?.get(cacheKey, 'json')
  if (cached) return cached

  if (!env.YOUTUBE_API_KEY) return null

  const title = anime.title?.english || anime.title?.romaji || anime.title?.native || anime.title
  if (!title) return null

  const url = new URL('https://www.googleapis.com/youtube/v3/search')
  url.searchParams.set('part', 'snippet')
  url.searchParams.set('type', 'video')
  url.searchParams.set('maxResults', '1')
  url.searchParams.set('q', `${title} official trailer`)
  url.searchParams.set('key', env.YOUTUBE_API_KEY)

  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null
    const json = await res.json()
    const item = json?.items?.[0]
    const videoId = item?.id?.videoId
    if (!videoId) return null
    const trailer = {
      id: videoId,
      site: 'youtube',
      thumbnail: item?.snippet?.thumbnails?.high?.url || null,
    }
    await cache?.put(cacheKey, JSON.stringify(trailer), { expirationTtl: 86400 * 30 })
    return trailer
  } catch {
    return null
  }
}