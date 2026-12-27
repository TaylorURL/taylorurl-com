/**
 * ml-bridge-relay — carries the Material Logistics sync to the Smyrna Tools bridge without the caller
 * ever holding the bridge key.
 *
 * The bridge takes one long-lived key, so whoever reads a copy of it can write the haul data. A sync
 * run records everything it reads, so a key read by the run ends up in its log. The run here holds
 * only a token: it asks the database for one (public.ml_bridge_token, callable by the database owner
 * alone), the token is good for five minutes and one call, and this function spends it, reads the key
 * from the vault on the server side and forwards the body unchanged.
 */
import { serviceClient } from '../_shared/utils/DBUtility.ts'

const BRIDGE = 'https://db.smyrnatools.com/functions/v1/ml-bridge'

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const token = req.headers.get('x-ml-relay-token') ?? ''
  if (!/^[0-9a-f]{48}$/.test(token)) return json({ error: 'missing or malformed token' }, 401)

  const { data: key, error } = await serviceClient().rpc('ml_bridge_spend', { p_token: token })
  if (error) return json({ error: 'token check failed' }, 500)
  if (!key) return json({ error: 'token expired or already used' }, 401)

  const res = await fetch(BRIDGE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-ml-bridge-key': key },
    body: await req.text(),
  })
  return new Response(await res.text(), {
    status: res.status,
    headers: {
      'Content-Type': res.headers.get('Content-Type') ?? 'application/json',
      'Cache-Control': 'no-store',
    },
  })
})
