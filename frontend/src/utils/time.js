/**
 * Format a non-negative number of seconds as HH:MM:SS.
 */
export function formatDuration(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(Number(totalSeconds) || 0))
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const seconds = safeSeconds % 60

  return [hours, minutes, seconds]
    .map((unit) => String(unit).padStart(2, '0'))
    .join(':')
}

/**
 * Calculate live elapsed seconds for an active timer.
 * - Running: durationSeconds + elapsed since lastResumedAt
 * - Paused (or other): durationSeconds
 */
export function calculateElapsedSeconds(activeTimer, nowMs = Date.now()) {
  if (!activeTimer) return 0
  const baseSeconds = Math.max(
    0,
    Math.floor(Number(activeTimer.durationSeconds) || 0)
  )

  if (activeTimer.status !== 'Running' || !activeTimer.lastResumedAt) {
    return baseSeconds
  }

  const resumedAtMs = Date.parse(activeTimer.lastResumedAt)
  if (Number.isNaN(resumedAtMs)) {
    return baseSeconds
  }

  return baseSeconds + Math.max(0, Math.floor((nowMs - resumedAtMs) / 1000))
}
