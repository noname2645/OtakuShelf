// localStorage cache helpers (stale-while-revalidate for the homepage + hero).

export function readCache(key, { maxAgeMs = Infinity } = {}) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const writtenAt = parseInt(localStorage.getItem(`${key}_time`) || '0', 10)
    if (Date.now() - writtenAt > maxAgeMs) return null
    return parsed
  } catch {
    return null
  }
}

export function writeCache(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    localStorage.setItem(`${key}_time`, Date.now().toString())
  } catch {
    /* storage full / private mode — cache is best-effort */
  }
}

export function clearCache(key) {
  try {
    localStorage.removeItem(key)
    localStorage.removeItem(`${key}_time`)
  } catch { /* noop */ }
}