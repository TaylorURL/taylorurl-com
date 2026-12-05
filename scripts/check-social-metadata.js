/**
 * Checks each channel's cadence metadata is a shape Buffer will accept on an edit.
 *
 * Promoting a draft is an `editPost` that names the post's type for the first
 * time, because a draft is written with no service metadata at all. Buffer
 * validates that transition more strictly than it validates a create: a Google
 * Business whats-new post that arrives without `detailsWhatsNew.button` is
 * refused with `Google Business whats-new posts require button when switching
 * post type`, while the identical metadata on a create is accepted.
 *
 * That asymmetry is why this needs its own check. The queue went on placing
 * posts directly and reporting a healthy runway while every promotion failed,
 * so the only signal was a line in a log nobody reads. A shape checked here
 * fails on the pull request instead.
 *
 *   npm run check:social-metadata
 */
import { CADENCE } from '../lib/social/buffer.js'

/** The call-to-action values Buffer's `GoogleBusinessPostActionType` accepts. */
const GOOGLE_BUTTONS = new Set(['book', 'call', 'learn_more', 'none', 'order', 'shop', 'signup'])

/** The post types Buffer's `PostTypeGoogleBusiness` accepts. */
const GOOGLE_TYPES = new Set(['event', 'offer', 'whats_new'])

/** Where the details for each Google post type are carried. */
const GOOGLE_DETAILS = {
  event: 'detailsEvent',
  offer: 'detailsOffer',
  whats_new: 'detailsWhatsNew',
}

const failures = []
let checks = 0

function check(what, ok) {
  checks += 1
  if (!ok) failures.push(what)
}

for (const [name, cadence] of Object.entries(CADENCE)) {
  check(`${name} declares metadata`, cadence.metadata && typeof cadence.metadata === 'object')
  const services = Object.keys(cadence.metadata ?? {})
  check(`${name} names exactly one service`, services.length === 1)

  for (const service of services) {
    const meta = cadence.metadata[service]
    check(`${name}.${service} names a type`, typeof meta.type === 'string' && meta.type.length > 0)

    if (service !== 'google') continue

    check(`${name} type is one Buffer knows`, GOOGLE_TYPES.has(meta.type))
    const details = GOOGLE_DETAILS[meta.type]
    check(`${name} carries ${details}`, meta[details] && typeof meta[details] === 'object')

    // The refusal this whole file exists for.
    if (meta.type === 'whats_new') {
      const button = meta.detailsWhatsNew?.button
      check(`${name} sets a button, which an edit requires`, typeof button === 'string')
      check(`${name} button is one Buffer knows`, GOOGLE_BUTTONS.has(button))
    }
  }
}

if (failures.length) {
  for (const failure of failures) console.error(`social metadata: ${failure}`)
  process.exit(1)
}

console.log(`social metadata holds ${checks} checks: every cadence carries a shape an edit accepts`)
