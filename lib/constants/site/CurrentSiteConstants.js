// The only reader of `process.env.SITE`. Import it by relative path, never `@lib`: functions and
// node scripts resolve no aliases, so an aliased import fails in production.

import { DEFAULT_SITE_KEY, SITE_KEYS, taylorurl, taylorwebsite } from './SiteRegistryConstants.js'

// No `.trim()`: a method call stops the bundler folding this to a constant,
// which ships both sites' content in both bundles.
const raw = process.env.SITE
const requested = raw === undefined || raw === '' ? DEFAULT_SITE_KEY : raw

// Fail rather than fall back: a typo would silently deploy one site's content on the other domain.
if (!SITE_KEYS.includes(requested)) {
  throw new Error(
    `SITE="${requested}" names no site. Known keys: ${SITE_KEYS.join(', ')}. ` +
      `Leave SITE unset to build ${DEFAULT_SITE_KEY}.`
  )
}

/**
 * The resolved record; read-only. A comparison, not `SITES[requested]`, so the
 * bundler drops the other site's record. A third site must be added here too.
 */
export const SITE = requested === 'taylorwebsite' ? taylorwebsite : taylorurl

/** True on the subsidiary build; folds to a literal so the other side's copy is dropped. */
export const IS_SECOND_SITE = requested === 'taylorwebsite'

// Copies of `SITE.reviews` and `SITE.localSeo` the bundler can fold, for deciding what a bundle
// holds. `CurrentSiteConstants.test.js` keeps them in step.
export const PUBLISHES_REVIEWS = requested !== 'taylorwebsite'

export const HAS_LOCAL_SEO = requested !== 'taylorwebsite'

// Whether this deployment runs the crons. Both projects register every cron, so each scheduled
// handler returns 204 when this is false, or both would send the same mail.
export function ownsSchedules() {
  return SITE.runsSchedules === true
}
