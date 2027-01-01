/**
 * Serves the browser tracker to every tracked site. The site key on the tag is public; the origin
 * allowlist in analytics-ingest is what stops another site from using it.
 */
import { TRACKER_SOURCE } from '../_shared/constants/analytics/TrackerSourceConstants.ts'

// Short, so a tracker change is live everywhere within minutes of a deploy.
const CACHE_SECONDS = 300

const INGEST_URL = `${Deno.env.get('SUPABASE_URL') ?? ''}/functions/v1/analytics-ingest`

const SCRIPT = TRACKER_SOURCE.replaceAll('__INGEST_URL__', INGEST_URL)

Deno.serve((req: Request) => {
  // No body: some proxies hand this answer to the page as a script, and any text would throw.
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'content-type',
      },
    })
  }
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 })

  return new Response(SCRIPT, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': `public, max-age=${CACHE_SECONDS}`,
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff',
    },
  })
})
