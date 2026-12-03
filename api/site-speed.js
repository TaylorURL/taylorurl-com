// Runs two real page loads on Google's hardware, so it gets minutes, not seconds, to finish.
import { bearerOr401, methodsOr405, servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { proxyToEdge } from '../lib/services/http/ProxyService.js'

const UPSTREAM =
  process.env.SITE_SPEED_URL || 'https://gujgtjqqurildqurpffh.supabase.co/functions/v1/site-speed'
const TIMEOUT_MS = 170_000

export const config = { maxDuration: 300 }

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (!bearerOr401(request, response)) return
  if (!methodsOr405(request, response, ['GET', 'POST'])) return

  await proxyToEdge(request, response, {
    upstream: UPSTREAM,
    timeoutMs: TIMEOUT_MS,
    name: 'the measurement endpoint',
    searchParams: { site: request.query.site },
  })
}
