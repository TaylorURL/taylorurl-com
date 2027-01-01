/**
 * Forwards one sync call to the bridge, so the caller never holds the bridge key.
 * The caller sends a token from `public.ml_bridge_token`, good for five minutes and one call.
 */
import { serviceClient } from '../_shared/services/db/DBClientService.ts'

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
