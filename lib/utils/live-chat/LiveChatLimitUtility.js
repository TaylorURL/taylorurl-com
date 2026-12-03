// Counted in the database so the ceiling holds across instances; set well above an
// ordinary exchange of ten to fifteen turns.
export const LIMITS = {
  perCallerHour: 25,
  perCallerDay: 60,
  perSessionTurns: 30,
  perDay: 600,
}

/**
 * The refusal sentence when a ceiling is hit, or null when there is room.
 * @param {{callerHour: number, callerDay: number, sessionTurns: number, day: number}} counts
 * @returns {string|null}
 */
export function overCeiling(counts) {
  if (counts.sessionTurns >= LIMITS.perSessionTurns) {
    return 'That is a long thread, and I have reached the end of what I can carry in one. Trenton picks it up from here: trenton@taylorurl.com, or (936) 391-1956.'
  }

  if (counts.callerHour >= LIMITS.perCallerHour || counts.callerDay >= LIMITS.perCallerDay) {
    return 'That is as much as this connection gets for now. If there is more to talk about, Trenton is at trenton@taylorurl.com or (936) 391-1956.'
  }

  if (counts.day >= LIMITS.perDay) {
    return 'The assistant is at its limit for today. Trenton reads everything sent to trenton@taylorurl.com, and answers.'
  }

  return null
}

/** Seconds for Retry-After; a used-up session never reopens, so it gets a full day. */
export function retryAfter(counts) {
  if (counts.sessionTurns >= LIMITS.perSessionTurns) return 86400
  if (counts.callerHour >= LIMITS.perCallerHour) return 3600
  return 86400
}
