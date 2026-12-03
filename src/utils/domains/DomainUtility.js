// Apex domains are shown with `www.`; a host with a subdomain is left alone, since `www.` there names no real host.

// Suffixes whose registrable name is two labels rather than one, so a host
// under them is still an apex. Anything longer than this is a subdomain.
const TWO_LABEL_SUFFIXES = new Set([
  'co.uk',
  'org.uk',
  'me.uk',
  'com.au',
  'net.au',
  'org.au',
  'co.nz',
  'co.za',
  'com.br',
  'co.jp',
  'com.mx',
])

function isApex(host) {
  const labels = host.split('.')
  if (labels.length < 2) return false
  const lastTwo = labels.slice(-2).join('.')
  return labels.length === (TWO_LABEL_SUFFIXES.has(lastTwo) ? 3 : 2)
}

/**
 * The form hosts are compared in, since the console, monitor and Google data spell one site differently.
 * @param {string} host - A hostname or an origin.
 * @returns {string} The bare host, lowercased, with no `www.`.
 */
export function bareDomain(host) {
  if (!host) return ''
  return String(host)
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .toLowerCase()
    .replace(/^www\./, '')
}

/**
 * @param {string} host - A hostname as the monitor recorded it.
 * @returns {string} The same host, written with `www.` when it is an apex.
 */
export function displayDomain(host) {
  if (!host) return ''
  const bare = String(host)
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase()
  if (!bare || bare.startsWith('www.')) return bare
  return isApex(bare) ? `www.${bare}` : bare
}
