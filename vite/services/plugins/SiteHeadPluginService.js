import { SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

/** `%SITE_X%` in index.html, filled from the record. */
const TOKEN = /%SITE_([A-Z_]+)%/g

/** `<!--site:flag-->…<!--/site:flag-->`, kept or cut by the record's flag. */
const FENCE = /[ \t]*<!--site:([a-zA-Z]+)-->\n?([\s\S]*?)[ \t]*<!--\/site:\1-->\n?/g

// A fixed list, so a token cannot pull a record field that was never meant for the head.
const values = site => ({
  ORIGIN: site.origin,
  BRAND: site.brandName,
  SHORT_NAME: site.shortName,
  ERROR_LABEL: site.errorLabel,
  FEED_TITLE: site.feedTitle ?? '',
  // No `??` here: these sit inside flag fences, so a null means a published tag with no ID, and the throw should catch it.
  ANALYTICS_SITE_KEY: site.analyticsSiteKey,
  GA_ID: site.gaId,
  META_PIXEL_ID: site.metaPixelId,
  ADS_ID: site.adsId,
})

/**
 * Fills index.html for the site being built: replaces `%SITE_X%` tokens and keeps or cuts flag fences.
 * The prerender reuses this one head on every route, so there is one file, not one per site.
 * Throws on an unfilled token or an unmatched fence, since either would ship without any visible error.
 */
export function withSiteHead(html, site = SITE) {
  const table = values(site)

  const fenced = html.replace(FENCE, (whole, flag, body) => (site[flag] ? body : ''))

  // A leftover marker means one half of a pair was misspelled, so its region was never cut.
  const stray = fenced.match(/<!--\/?site:[a-zA-Z]+-->/)
  if (stray) {
    throw new Error(
      `site-head: unmatched fence marker ${stray[0]} in index.html — ` +
        'the region it opens is being published unconditionally'
    )
  }

  const filled = fenced.replace(TOKEN, (whole, name) => {
    const value = table[name]
    if (value === undefined || value === null) {
      throw new Error(`site-head: ${whole} has no value for site "${site.key}"`)
    }
    return String(value)
  })

  const survivor = filled.match(TOKEN)
  if (survivor) throw new Error(`site-head: ${survivor[0]} was never filled in`)

  return filled
}

// Order matters: must run before the review-schema plugin, which looks up the business node by the `@id` set here.
// No `apply` key, so dev fails on a bad token the same way the build does.
export default function siteHeadPlugin() {
  return {
    name: 'taylorurl-site-head',
    transformIndexHtml: {
      order: 'pre',
      handler: html => withSiteHead(html),
    },
  }
}
