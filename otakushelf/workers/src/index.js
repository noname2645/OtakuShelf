import './middleware/strip-cf-connecting-ip.js'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import { trimTrailingSlash } from 'hono/trailing-slash'

import authRoutes from './routes/auth.js'
import profileRoutes from './routes/profile.js'
import settingsRoutes from './routes/settings.js'
import mfaRoutes from './routes/mfa.js'
import listRoutes from './routes/list.js'
import animeRoutes from './routes/anime.js'
import aiRoutes from './routes/ai.js'
import badgeRoutes from './routes/badges.js'
import healthRoutes from './routes/health.js'
import sitemapRoutes from './routes/sitemap.js'

const app = new Hono()

app.use('*', cors({
  origin: (origin) => origin || '*',
  credentials: true,
}))
app.use('*', secureHeaders())
app.use('*', logger())
app.use('*', trimTrailingSlash())

app.route('/auth', authRoutes)
app.route('/api/auth', authRoutes)
app.route('/api/profile', profileRoutes)
app.route('/api/settings', settingsRoutes)
app.route('/api/mfa', mfaRoutes)
app.route('/api/list', listRoutes)
app.route('/api/anime', animeRoutes)
app.route('/api/ai', aiRoutes)
app.route('/api/badges', badgeRoutes)
app.route('/api', healthRoutes)
app.route('/sitemaps', sitemapRoutes)

app.get('/healthz', (c) => c.json({ status: 'ok' }))
app.get('/api/ping', (c) => c.json({ status: 'ok', timestamp: Date.now() }))

app.notFound((c) => c.json({ status: 'error', message: 'Route not found' }, 404))

app.onError((err, c) => {
  console.error('Unhandled error:', err)

  // Surface missing configuration as a 503 instead of an opaque 500, so a
  // half-configured deployment (or a local dev .dev.vars) is obvious.
  const message = err?.message || ''
  const missing = message.match(/([A-Z_][A-Z0-9_]+) is (?:not configured|missing)/)
  if (missing) {
    return c.json({ status: 'error', message: `Server misconfigured: ${missing[1]} is not set`, code: 'MISSING_CONFIG' }, 503)
  }
  if (err?.name === 'PrismaClientInitializationError' || /Environment variable not found: DATABASE_URL/.test(message)) {
    return c.json({ status: 'error', message: 'Server misconfigured: DATABASE_URL is not set', code: 'MISSING_CONFIG' }, 503)
  }

  return c.json({ status: 'error', message: 'Internal server error' }, 500)
})

// ── WebSocket via Durable Object ─────────────────────────────────────────────
export { UserConnection } from './user-connection.js'

export default {
  fetch(request, env, ctx) {
    const url = new URL(request.url)

    // Route WebSocket upgrade requests to Durable Object
    if (url.pathname === '/ws' && request.headers.get('Upgrade') === 'websocket') {
      const userId = url.searchParams.get('userId')
      if (!userId) {
        return new Response('Missing userId', { status: 400 })
      }
      const doId = env.USER_CONNECTIONS.idFromName(userId)
      const stub = env.USER_CONNECTIONS.get(doId)
      return stub.fetch(request)
    }

    // All other requests go through Hono
    return app.fetch(request, env, ctx)
  },

  // Pre-warm the hero-trailers KV cache on cron schedule so new users never hit a cold MAL fetch
  async scheduled(controller, env, ctx) {
    const { getRanking, getYouTubeTrailer, filterAdult } = await import('./utils/malClient.js')

    const HERO_RANKINGS = {
      current: { rankingType: 'bypopularity' },
      golden: { rankingType: 'all' },
      millen: { rankingType: 'favorite' },
      movie: { rankingType: 'movie' },
      upcoming: { rankingType: 'upcoming' },
    }

    const results = await Promise.allSettled(
      Object.entries(HERO_RANKINGS).map(async ([era, { rankingType }]) => {
        const { items } = await getRanking(env, { rankingType, limit: 10 })
        return { era, media: filterAdult(items) }
      })
    )

    const eraData = {}
    for (const result of results) {
      if (result.status === 'fulfilled') {
        eraData[result.value.era] = result.value.media
      }
    }

    if (Object.values(eraData).some(arr => arr?.length > 0)) {
      const playlist = []
      for (const item of Object.values(eraData).flat()) {
        if (playlist.length >= 12) break
        item.trailer = await getYouTubeTrailer(env, env.CACHE, item)
        playlist.push(item)
      }
      await env.CACHE.put('hero-trailers', JSON.stringify(playlist), { expirationTtl: 21600 })
      console.log('Hero trailers cache pre-warmed via scheduled handler')
    } else {
      console.error('Scheduled hero-trailers refresh: all MAL queries failed')
    }
  },
}
