// The collector's name for an arrival with no referrer.
const DIRECT = 'direct'

function hostOf(source) {
  return String(source || '')
    .toLowerCase()
    .replace(/^[a-z][\w+.-]*:\/\//, '')
    .split('/')[0]
}

/** A source as a reader sees it: the host without `www.`, or "Direct" for no referrer. */
export function sourceLabel(source) {
  const host = hostOf(source)
  if (!host || host === DIRECT) return 'Direct'
  return host.replace(/^www\./, '')
}
