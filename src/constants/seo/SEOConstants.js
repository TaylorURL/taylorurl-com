/**
 * `SITE_URL` has no trailing slash. `SERVICE_AREAS` is not `SERVICE_TOWNS`: it lists where the work
 * reaches, while `SERVICE_TOWNS` lists towns with enough to fill their own page.
 */

// Relative, not `@lib`: also loaded from Vite's config and under bare node, where aliases don't resolve.
import { HAS_LOCAL_SEO, SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

export const SITE_URL = SITE.origin
export const BUSINESS_ID = `${SITE_URL}/#business`

/**
 * Organization node so `BUSINESS_ID` references resolve on the site with no local business node.
 * Null on the studio, whose `index.html` already publishes one under the same `@id`.
 */
export const ORGANIZATION = HAS_LOCAL_SEO
  ? null
  : {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': BUSINESS_ID,
      name: SITE.brandName,
      legalName: SITE.brandName,
      description: SITE.head.description,
      url: SITE_URL,
      logo: `${SITE_URL}/images/TaylorURL-Logo.png`,
      image: `${SITE_URL}${SITE.head.image}`,
      email: SITE.supportEmail,
      // The digits a dial takes, which is the form the studio's node states and
      // the form a directory is matched against.
      telephone: SITE.phoneHref.replace(/^tel:/, ''),
    }

const STUDIO_SERVICE_AREAS = [
  'Baytown',
  'Highlands',
  'Mont Belvieu',
  'Channelview',
  'Crosby',
  'La Porte',
  'Deer Park',
  'Pasadena',
  'East Houston',
  'Houston',
]

/**
 * `areaServed` is undefined, not [], on a site with no locality: an empty array claims the work reaches nowhere.
 * Uses `HAS_LOCAL_SEO`, not `SITE.localSeo`, so the bundler drops the town list from the other site.
 */
export const SERVICE_AREAS = HAS_LOCAL_SEO ? STUDIO_SERVICE_AREAS : []

export const AREA_SERVED = HAS_LOCAL_SEO
  ? STUDIO_SERVICE_AREAS.map(name => ({
      '@type': 'City',
      name,
      containedInPlace: { '@type': 'State', name: 'Texas' },
    }))
  : undefined

/**
 * Build a BreadcrumbList JSON-LD node from an ordered crumb list.
 * Each crumb is `{ name, path }`; the final crumb represents the current page.
 */
export function breadcrumbSchema(crumbs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: `${SITE_URL}${crumb.path}`,
    })),
  }
}

/**
 * Build an FAQPage JSON-LD node from question-and-answer pairs, each `{ q, a }`,
 * in the order the page asks them.
 */
export function faqSchema(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(item => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  }
}
