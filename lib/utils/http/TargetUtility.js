// Callers fetch whatever the address returns, so anything not on the public
// internet is refused here to block requests into the function's own network.
const ADDRESS_MAX = 300

const CLOSED_HOSTS = new Set(['localhost', 'localhost.localdomain', 'broadcasthost', '0.0.0.0'])
const CLOSED_SUFFIXES = ['.local', '.internal', '.localhost', '.home.arpa', '.lan']

function privateIpv4(host) {
  const parts = host.split('.')
  if (parts.length !== 4) return false
  const octets = parts.map(part => (/^\d{1,3}$/.test(part) ? Number(part) : -1))
  if (octets.some(octet => octet < 0 || octet > 255)) return false

  const [a, b] = octets
  if (a === 10 || a === 127 || a === 0) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 169 && b === 254) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  if (a >= 224) return true
  return false
}

function privateIpv6(host) {
  const bare = host.replace(/^\[|\]$/g, '').toLowerCase()
  if (!bare.includes(':')) return false
  if (bare === '::1' || bare === '::') return true
  if (/^f[cd]/.test(bare)) return true
  if (/^fe[89ab]/.test(bare)) return true
  // An address carrying an embedded v4 one is only as public as that address.
  const embedded = bare.match(/(\d{1,3}(?:\.\d{1,3}){3})$/)
  return embedded ? privateIpv4(embedded[1]) : false
}

/**
 * The parsed URL, or a fault sentence callers show the visitor as is.
 * @param {string} value - Whatever was typed in the field.
 * @returns {{ url: URL } | { fault: string }}
 */
export function target(value) {
  const typed = typeof value === 'string' ? value.trim() : ''
  if (!typed) return { fault: 'Enter a web address.' }
  if (typed.length > ADDRESS_MAX) return { fault: 'That address is too long to be a website.' }

  let url
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`)
  } catch {
    return { fault: 'That does not look like a web address.' }
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { fault: 'Only web addresses starting http or https can be checked.' }
  }
  if (url.username || url.password) {
    return { fault: 'Leave the sign-in details out of the address.' }
  }

  const host = url.hostname.toLowerCase()
  if (CLOSED_HOSTS.has(host) || CLOSED_SUFFIXES.some(suffix => host.endsWith(suffix))) {
    return { fault: 'That address is not a public website.' }
  }
  if (privateIpv4(host) || privateIpv6(host)) {
    return { fault: 'That address is not a public website.' }
  }
  // A dotless name is a machine on a local network; a trailing dot is that name disguised.
  if (!host.includes('.') || host.endsWith('.')) {
    return { fault: 'That address is not a public website.' }
  }

  return { url }
}
