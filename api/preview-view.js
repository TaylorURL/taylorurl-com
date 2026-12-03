/**
 * Records a preview view. The page's own gate cannot spot mail scanners (they run real
 * browsers), so the visit's network is checked here. Always answers 204 so a scanner learns nothing.
 */
import { connect } from '../lib/services/db/DBClientService.js'
import { readBody } from '../lib/utils/http/BodyUtility.js'
import { servedHereOr404 } from '../lib/utils/http/GuardUtility.js'
import { callerAddress, callerWindow } from '../lib/utils/http/RateUtility.js'
import { judgeVisit } from '../lib/utils/outreach/ScannerUtility.js'

const SLUG = /^[a-z0-9-]{2,63}$/
const TEMPLATE = /^[a-z]{2,24}$/

const views = callerWindow({ limit: 10, windowMs: 60 * 1000 })

/** Returns { slug, template } when the body is a valid view, else null. */
export function cleanView(body) {
  if (!body || typeof body !== 'object') return null
  const { slug, template } = body
  if (!SLUG.test(slug ?? '') || !TEMPLATE.test(template ?? '')) return null
  return { slug, template }
}

export default async function handler(request, response) {
  if (!servedHereOr404(request, response)) return
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    response.status(405).end()
    return
  }
  response.setHeader('Cache-Control', 'no-store')

  const address = callerAddress(request)
  if (!views.allows(address)) {
    response.status(429).end()
    return
  }
  const view = cleanView(readBody(request))
  const connected = view && connect()
  if (!connected) {
    response.status(204).end()
    return
  }

  const agent = String(request.headers['user-agent'] ?? '').slice(0, 400)
  const visit = await judgeVisit(address, agent)
  const { error } = await connected.db.rpc('preview_view', {
    p_slug: view.slug,
    p_industry: view.template,
    p_address: address,
    p_agent: agent,
    p_asn: visit.asn,
    p_network: visit.owner,
    p_scanner: visit.scanner,
    p_automated: visit.automated,
  })
  if (error) console.error('preview view: %s', error.message)
  response.status(204).end()
}
