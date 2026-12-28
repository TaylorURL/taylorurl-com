/**
 * analytics-tracker — serves the browser tracker to every tracked site.
 *
 * A site includes it with one tag:
 *
 *   <script src=".../functions/v1/analytics-tracker" data-site="sa_..." defer></script>
 *
 * The site key is public by design — it is readable in the page source of any
 * site that uses it. What stops it being useful anywhere else is the origin
 * allowlist that analytics-ingest checks on every hit.
 *
 * A site that keeps pages of its own — a workspace, a sign-in — names them on
 * the same tag with data-ignore, and the tracker files nothing for them. The
 * declaration is the site's rather than this function's, because one tracker
 * serves them all.
 *
 * Served with a five-minute cache: long enough that repeat visits and crawlers
 * do not re-fetch it constantly, short enough that a change to the tracker is
 * live everywhere within minutes of the deploy.
 *
 * A preflight answers 204 with no body. This address is loaded as a script, and
 * some proxies and crawlers probe it with OPTIONS and then hand that answer to
 * the page; a body of plain text there runs as JavaScript and throws, while an
 * empty one runs as nothing.
 */
import { TRACKER_SOURCE } from '../_shared/constants/analytics/TrackerSourceConstants.ts'

const CACHE_SECONDS = 300

const INGEST_URL = `${Deno.env.get('SUPABASE_URL') ?? ''}/functions/v1/analytics-ingest`

const SCRIPT = TRACKER_SOURCE.replaceAll('__INGEST_URL__', INGEST_URL)

Deno.serve((req: Request) => {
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
