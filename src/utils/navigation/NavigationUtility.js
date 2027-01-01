import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import { STATIC_ROUTES as SECOND_SITE_ROUTES } from '../../../lib/constants/site/TaylorwebsiteRouteConstants.js'
import { SERVICE_MARKS } from '../../constants/pages/ServiceMarkConstants.js'
import { REVIEW_SOURCE_MARKS } from '../../constants/reputation/ReviewSourceMarkConstants.js'
import { reviewSourcesWith } from '../reputation/ReviewUtility.js'

export const serviceEntry = service => ({
  to: service.path,
  label: service.name,
  summary: service.summary,
  mark: SERVICE_MARKS[service.slug],
})

// Fallback slug for an entry without one; matches the spelling existing entries use.
export const studySlug = project =>
  project.slug ||
  project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

// Built from the review registry; a network with no address is dropped. Uses the build-time key so the other site drops it.
export const reviewLinks = (link, summarised) =>
  IS_SECOND_SITE
    ? []
    : reviewSourcesWith(link).map(source => ({
        href: source[link],
        label: source.label,
        summary: summarised ? source.holds : undefined,
        mark: REVIEW_SOURCE_MARKS[source.key],
      }))

/** Filtered against the route table so a link to a page this site does not serve cannot ship as a 404. */
const SERVED = new Set(SECOND_SITE_ROUTES.map(route => route.path))

/** Read from the string so a row cannot claim to be off-site while carrying a path. */
const isOffSite = target => typeof target === 'string' && target.includes('://')

/** Off-site `href` rows are kept: filtering on `to` alone would silently drop them on the subsidiary. */
export const served = links =>
  IS_SECOND_SITE ? links.filter(link => isOffSite(link.href) || SERVED.has(link.to)) : links

/** For links written into components by hand, so they follow the route table too. */
export const serves = target => isOffSite(target) || !IS_SECOND_SITE || SERVED.has(target)

export const asLink = service => ({ to: service.path, label: service.name })
