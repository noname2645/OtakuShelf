import { Hono } from 'hono'
import { success } from '../utils/response.js'

const router = new Hono()

// ── GET /api/health ──────────────────────────────────────────────────────────
router.get('/health', async (c) => {
  const info = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: c.env.ENVIRONMENT || 'development',
    uptime: Math.floor((Date.now() - (c.get('startTime') || Date.now())) / 1000),
    database: 'mongodb-atlas',
    cache: c.env.CACHE ? 'connected' : 'not configured',
    storage: c.env.UPLOADS ? 'connected' : 'not configured',
    // Booleans only — lets you spot a half-configured env at a glance.
    // (Presence, not validity: a revoked key still reads as true.)
    configured: {
      database: Boolean(c.env.DATABASE_URL),
      anime: Boolean(c.env.MAL_CLIENT_ID),
      trailers: Boolean(c.env.YOUTUBE_API_KEY),
      ai: Boolean(c.env.MISTRAL_API_KEY),
      email: Boolean(c.env.BREVO_API_KEY),
      googleAuth: Boolean(c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET),
    },
  }

  return success(c, 'Health check', info)
})



export default router
