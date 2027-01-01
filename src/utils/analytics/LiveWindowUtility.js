// Used until the first answer arrives; the payload's real window replaces it.
const LIVE_WINDOW_SECONDS = 90

/** The caption for the window a live count was taken over, read from the payload that holds the count. */
export function liveWindowLabel(live) {
  const seconds =
    live?.window_seconds ?? (live?.window_minutes ? live.window_minutes * 60 : LIVE_WINDOW_SECONDS)
  const whole = Math.max(1, Math.round(seconds))
  return whole < 120 ? `last ${whole} seconds` : `last ${Math.round(whole / 60)} minutes`
}
