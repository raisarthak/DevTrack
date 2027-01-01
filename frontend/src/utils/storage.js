/**
 * Build a user-scoped localStorage key. Returns null when userId is missing.
 */
export function getUserStorageKey(baseKey, userId) {
  if (!baseKey || !userId) return null
  return `${baseKey}_${userId}`
}

/**
 * Read JSON data from a user-scoped localStorage key.
 * Never reads legacy global keys or writes when userId is missing.
 */
export function loadUserStorage(baseKey, userId, fallback) {
  const key = getUserStorageKey(baseKey, userId)
  if (!key) return fallback

  try {
    const saved = localStorage.getItem(key)
    if (!saved) return fallback
    const parsed = JSON.parse(saved)
    return Array.isArray(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}

/**
 * Write JSON data to a user-scoped localStorage key.
 * No-ops when userId is missing (logged out).
 */
export function saveUserStorage(baseKey, userId, value) {
  const key = getUserStorageKey(baseKey, userId)
  if (!key) return false

  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
