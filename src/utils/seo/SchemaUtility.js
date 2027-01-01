import { SITE_URL } from '../../constants/seo/SEOConstants.js'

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
