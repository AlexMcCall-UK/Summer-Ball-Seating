/**
 * Simple in-memory rate limiter for per-user request throttling
 * This prevents any single user from exhausting the project quota
 */

interface RateLimitEntry {
  count: number
  resetTime: number
}

const rateLimitStore = new Map<string, RateLimitEntry>()

// Configuration
const RATE_LIMIT_WINDOW = 60 * 1000 // 1 minute window
const RATE_LIMIT_MAX_REQUESTS = 30 // Max 30 requests per minute per user

/**
 * Check if a user has exceeded their rate limit
 * Returns true if within limit, false if exceeded
 */
export function checkRateLimit(userId: string): boolean {
  const now = Date.now()
  const entry = rateLimitStore.get(userId)

  if (!entry) {
    // First request from this user
    rateLimitStore.set(userId, {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW,
    })
    return true
  }

  if (now > entry.resetTime) {
    // Window has passed, reset
    rateLimitStore.set(userId, {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW,
    })
    return true
  }

  // Still in window
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    // Exceeded limit
    return false
  }

  // Increment and allow
  entry.count++
  return true
}

/**
 * Get remaining requests for a user
 */
export function getRemainingRequests(userId: string): number {
  const entry = rateLimitStore.get(userId)
  if (!entry || Date.now() > entry.resetTime) {
    return RATE_LIMIT_MAX_REQUESTS
  }
  return Math.max(0, RATE_LIMIT_MAX_REQUESTS - entry.count)
}

/**
 * Get time until reset for a user (in seconds)
 */
export function getResetTime(userId: string): number {
  const entry = rateLimitStore.get(userId)
  if (!entry || Date.now() > entry.resetTime) {
    return 0
  }
  return Math.ceil((entry.resetTime - Date.now()) / 1000)
}

/**
 * Cleanup old entries (run periodically to prevent memory bloat)
 * This should be called occasionally to clean up stale entries
 */
export function cleanupRateLimitStore() {
  const now = Date.now()
  for (const [userId, entry] of rateLimitStore.entries()) {
    if (now > entry.resetTime) {
      rateLimitStore.delete(userId)
    }
  }
}

// Optional: Run cleanup every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(cleanupRateLimitStore, 5 * 60 * 1000)
}
