// Workaround: the deployed function's resolver answers ENOTFOUND for the Pi's Funnel name, which public resolvers find.
// The system resolver is asked first, so this stops being reached once that resolver answers.

import { request as openRequest } from 'node:https'
import { lookup as askTheSystem } from 'node:dns'

/** Two resolvers on different networks, so one wrong resolver cannot hide a live host. */
const PUBLIC_RESOLVERS = ['https://dns.google/resolve', 'https://cloudflare-dns.com/dns-query']

// Held under the widget probe's nine-second budget; only the first lookup pays it, since results are cached.
const RESOLVE_TIMEOUT_MS = 1500

// Seconds. Bounds on a record's TTL before re-asking.
const MIN_HOLD_S = 60
const MAX_HOLD_S = 600

// The answer may come behind a CNAME, so the chain is filtered rather than read at [0].
const A_RECORD = 1

const FOUND = new Map()

/**
 * Public-resolver A addresses for a name, cached by TTL; an empty answer moves on to the next resolver.
 *
 * @param {string} hostname
 * @returns {Promise<string[]>}
 */
export async function addressesFor(hostname) {
  const held = FOUND.get(hostname)
  if (held && held.until > Date.now()) return held.addresses

  for (const resolver of PUBLIC_RESOLVERS) {
    try {
      const answer = await fetch(`${resolver}?name=${encodeURIComponent(hostname)}&type=A`, {
        headers: { accept: 'application/dns-json' },
        signal: AbortSignal.timeout(RESOLVE_TIMEOUT_MS),
      })
      if (!answer.ok) continue

      const said = await answer.json()
      const records = (said.Answer || []).filter(row => row.type === A_RECORD)
      const addresses = records.map(row => row.data).filter(Boolean)
      if (!addresses.length) continue

      const ttl = Math.min(...records.map(row => Number(row.TTL) || MIN_HOLD_S))
      const hold = Math.min(Math.max(ttl, MIN_HOLD_S), MAX_HOLD_S)
      FOUND.set(hostname, { addresses, until: Date.now() + hold * 1000 })
      return addresses
    } catch {
      // Falls through to the next resolver.
    }
  }

  return []
}

/** Shaped as `dns.lookup` so a socket can use it unchanged. */
function lookup(hostname, options, done) {
  askTheSystem(hostname, options, (fault, ...answer) => {
    if (!fault) {
      done(null, ...answer)
      return
    }

    addressesFor(hostname)
      .then(addresses => {
        // Reports the system fault when no public resolver knows the name either.
        if (!addresses.length) {
          done(fault)
          return
        }
        if (options?.all) {
          done(
            null,
            addresses.map(address => ({ address, family: 4 }))
          )
          return
        }
        done(null, addresses[0], 4)
      })
      .catch(() => done(fault))
  })
}

function abandoned() {
  const stopped = new Error('The operation was aborted.')
  stopped.name = 'AbortError'
  return stopped
}

/**
 * One HTTPS request over the fallback lookup, returning the parts of a `Response` callers read.
 *
 * @param {string} address
 * @param {{method?: string, headers?: Record<string,string>, body?: string, signal?: AbortSignal}} [sent]
 * @returns {Promise<{ok: boolean, status: number, text: () => Promise<string>, json: () => Promise<unknown>}>}
 */
export function reach(address, sent = {}) {
  const { method = 'GET', headers = {}, body = null, signal } = sent

  return new Promise((answered, failed) => {
    if (signal?.aborted) {
      failed(abandoned())
      return
    }

    // Sent with a length: the assistant's server reads by Content-Length and never sees a chunked body.
    const sending = body === null ? null : Buffer.from(body, 'utf8')
    const url = new URL(address)
    const call = openRequest(
      url,
      {
        method,
        headers: sending ? { 'Content-Length': String(sending.byteLength), ...headers } : headers,
        lookup,
        // The name is what the certificate is for. The lookup above changed
        // which address is dialled and nothing else, so this has to stay the
        // name or the handshake is against the wrong identity.
        servername: url.hostname,
      },
      response => {
        const parts = []
        response.on('data', part => parts.push(part))
        response.on('end', () => {
          const said = Buffer.concat(parts).toString('utf8')
          answered({
            ok: response.statusCode >= 200 && response.statusCode < 300,
            status: response.statusCode,
            text: () => Promise.resolve(said),
            json: () => Promise.resolve(JSON.parse(said)),
          })
        })
        response.on('error', failed)
      }
    )

    const leave = () => {
      call.destroy()
      failed(abandoned())
    }
    signal?.addEventListener('abort', leave, { once: true })

    call.on('error', cause => {
      // A socket torn down by abort reports as a connection fault; the caller gets the abort instead.
      failed(signal?.aborted ? abandoned() : cause)
    })

    if (sending) call.write(sending)
    call.end()
  })
}
