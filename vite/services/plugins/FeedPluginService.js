import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import { BLOG_ROUTES, SITE_URL } from '../../constants/routes/SiteRouteConstants.js'

// index.html's autodiscovery link and the feed's atom:link both use this; aggregators drop a feed whose self link disagrees.
export const FEED_PATH = '/feed.xml'

const CHANNEL = {
  title: 'TaylorURL Blog',
  link: `${SITE_URL}/blog`,
  description:
    'Websites, search and speed for local businesses in Baytown and the Houston area, written from the work.',
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }

// One bare ampersand would make the whole feed unreadable, with no error at build time.
const xml = text => String(text).replace(/[&<>"']/g, character => ESCAPES[character])

// Uses the article's summary, not its body: the summary stands alone and the bodies are twenty times longer.
// Throws on a missing title, summary, topic or date, since readers silently drop such entries.
function renderItem({ path, name, summary, topic, series, published }) {
  const url = `${SITE_URL}${path}`
  for (const [field, value] of [
    ['title', name],
    ['summary', summary],
    ['topic', topic],
    ['date', published],
  ]) {
    if (!value) throw new Error(`feed: ${path} carries no ${field}`)
  }
  const lines = [
    `      <title>${xml(name)}</title>`,
    `      <link>${xml(url)}</link>`,
    `      <guid isPermaLink="true">${xml(url)}</guid>`,
    `      <pubDate>${published.toUTCString()}</pubDate>`,
    `      <category>${xml(topic)}</category>`,
  ]
  if (series) {
    const collection = `${SITE_URL}/blog/series/${series.slug}`
    lines.push(`      <category domain="${xml(collection)}">${xml(series.name)}</category>`)
  }
  lines.push(`      <description>${xml(summary)}</description>`)
  return `    <item>\n${lines.join('\n')}\n    </item>`
}

/**
 * The RSS document, built from BLOG_ROUTES only, so what readers get is what the checks verified.
 * `lastBuildDate` is the newest article, not the build time, so deploys that skip the blog do not look like updates.
 *
 * @returns {string} An RSS 2.0 document.
 */
export function renderFeed() {
  const articles = BLOG_ROUTES
  const head = [
    `    <title>${xml(CHANNEL.title)}</title>`,
    `    <link>${xml(CHANNEL.link)}</link>`,
    `    <description>${xml(CHANNEL.description)}</description>`,
    '    <language>en-us</language>',
    '    <docs>https://www.rssboard.org/rss-specification</docs>',
    `    <atom:link href="${xml(`${SITE_URL}${FEED_PATH}`)}" rel="self" type="application/rss+xml" />`,
  ]
  if (articles.length) {
    const newest = new Date(Math.max(...articles.map(article => article.published)))
    head.push(`    <pubDate>${newest.toUTCString()}</pubDate>`)
    head.push(`    <lastBuildDate>${newest.toUTCString()}</lastBuildDate>`)
  }
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    ...head,
    ...articles.map(renderItem),
    '  </channel>',
    '</rss>',
  ]
  return `${lines.join('\n')}\n`
}

// BLOG_ROUTES holds the studio's articles on every site, so only a site with `SITE.blog` writes a feed.
export default function feedPlugin() {
  let outDir = 'dist'
  return {
    name: 'taylorurl-feed',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    async closeBundle() {
      if (!SITE.blog) return
      await writeFile(join(outDir, FEED_PATH.slice(1)), renderFeed(), 'utf8')
    },
  }
}
