/**
 * Parses the RSS 2.0 feed and routes every entry through the site's router: a broken feed still returns 200.
 *   npm run check:feed
 */
import { readFile } from 'node:fs/promises'
import { expect as check, fail, finish } from '../../../../scripts/harness/CheckRunnerService.js'
import { allowExtensionlessImports } from '../../../../scripts/harness/ExtensionlessImportUtility.js'

allowExtensionlessImports()

const { BLOG_ROUTES, SITE_URL, SITEMAP_ROUTES } =
  await import('../../../constants/routes/SiteRouteConstants.js')
const { publishedAt } = await import('../../../utils/routes/SiteRouteUtility.js')
const { FEED_PATH, renderFeed } = await import('../FeedPluginService.js')
const { BLOG_POSTS } = await import('../../../../src/constants/blog/BlogPostConstants.js')
const { matchViewKeys } = await import('../../../../src/utils/routes/RouteMatchUtility.js')

const document = renderFeed()

/** Every tag and text run in order, or the offset where the scan stopped; unescaped characters stop the scan. */
function scan(text) {
  const token =
    /<\?[^>]*\?>|<!--[\s\S]*?-->|<\/([A-Za-z][\w:.-]*)>|<([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+="[^"<>]*")*)\s*(\/?)>|([^<]+)/g
  const stack = []
  const tokens = []
  let cursor = 0
  for (const match of text.matchAll(token)) {
    if (match.index !== cursor) return { stopped: cursor }
    cursor = match.index + match[0].length
    const [, closed, opened, attributes, selfClosing, run] = match
    if (closed) {
      if (stack.pop() !== closed) return { stopped: match.index }
    } else if (opened) {
      tokens.push({ tag: opened, attributes: attributes || '', path: [...stack, opened] })
      if (!selfClosing) stack.push(opened)
    } else if (run !== undefined) {
      tokens.push({ text: run, path: [...stack] })
    }
  }
  if (cursor !== text.length || stack.length) return { stopped: cursor }
  return { tokens }
}

const scanned = scan(document)
if (scanned.stopped !== undefined) {
  fail(`the feed is not well-formed XML, from character ${scanned.stopped}`)
  console.error(document.slice(Math.max(0, scanned.stopped - 80), scanned.stopped + 80))
  process.exit(1)
}
const { tokens } = scanned

const ENTITY = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/
for (const token of tokens) {
  if (token.text === undefined) continue
  check(!ENTITY.test(token.text), `an unescaped ampersand in <${token.path.at(-1)}>`)
  check(!/[<>]/.test(token.text), `an unescaped angle bracket in <${token.path.at(-1)}>`)
}

// Elements and text runs are counted apart: layout whitespace sits at the same path as its element.
const at = path => tokens.filter(token => token.tag && token.path.join('/') === path)
const textIn = path =>
  tokens
    .filter(token => token.text !== undefined && token.path.join('/') === path)
    .map(token => token.text)
const first = path => textIn(path)[0]

const root = tokens.find(token => token.tag)
check(root?.tag === 'rss', `the document's root is <${root?.tag}>, not <rss>`)
check(/ version="2\.0"/.test(root?.attributes ?? ''), 'the feed does not declare RSS version 2.0')
check(
  /xmlns:atom="http:\/\/www\.w3\.org\/2005\/Atom"/.test(root?.attributes ?? ''),
  'the feed uses an atom: prefix it never declares'
)
check(at('rss/channel').length === 1, 'the feed does not carry exactly one channel')

// RSS 2.0 requires all three on a channel.
for (const element of ['title', 'link', 'description']) {
  check(Boolean(first(`rss/channel/${element}`)), `the channel carries no <${element}>`)
}

// The feed's address is written in three places; they must all agree or the linked feed is a different file.
const shell = await readFile(new URL('../../../../index.html', import.meta.url), 'utf8')
const served = JSON.parse(
  await readFile(new URL('../../../../vercel.json', import.meta.url), 'utf8')
)

const advertised = /<link\b[^>]*rel="alternate"[^>]*>/s.exec(shell)?.[0] ?? ''
check(Boolean(advertised), 'no page on the site links to a feed')
check(
  /type="application\/rss\+xml"/.test(advertised),
  'the autodiscovery link does not declare the feed type'
)
check(
  advertised.includes(`href="${FEED_PATH}"`),
  `the page links to a feed at somewhere other than ${FEED_PATH}`
)
check(
  /title="[^"]+"/.test(advertised),
  'the autodiscovery link carries no title for a reader to subscribe under'
)

const headers = served.headers.find(rule => rule.source === FEED_PATH)?.headers ?? []
check(
  headers.some(
    header => header.key === 'Content-Type' && header.value.startsWith('application/rss+xml')
  ),
  `${FEED_PATH} is not served as a feed`
)

const self = at('rss/channel/atom:link')[0]
check(Boolean(self), 'the feed does not state its own address')
check(
  self?.attributes.includes(`href="${SITE_URL}${FEED_PATH}"`),
  `the feed's self link is not ${SITE_URL}${FEED_PATH}`
)
check(self?.attributes.includes('rel="self"'), 'the self link is not marked rel="self"')
check(
  self?.attributes.includes('type="application/rss+xml"'),
  'the self link does not declare the feed type'
)

const items = at('rss/channel/item')
check(
  items.length === BLOG_POSTS.length,
  `the feed carries ${items.length} entries against ${BLOG_POSTS.length} articles`
)

const links = textIn('rss/channel/item/link')
const guids = textIn('rss/channel/item/guid')
const titles = textIn('rss/channel/item/title')
const dates = textIn('rss/channel/item/pubDate')
const summaries = textIn('rss/channel/item/description')

for (const element of ['title', 'link', 'guid', 'pubDate', 'description']) {
  check(
    at(`rss/channel/item/${element}`).length === items.length,
    `${items.length - at(`rss/channel/item/${element}`).length} entries carry no <${element}>`
  )
}
check(new Set(guids).size === guids.length, 'two entries share an identifier')
check(
  guids.every((guid, index) => guid === links[index]),
  'an entry identifies itself as something other than its own address'
)
check(
  at('rss/channel/item/guid').every(token => token.attributes.includes('isPermaLink="true"')),
  'an entry identifies itself by an address it does not declare to be one'
)
check(
  titles.every(title => title.trim().length > 0),
  'an entry carries an empty title'
)
check(
  summaries.every(summary => summary.trim().length > 0),
  'an entry carries an empty summary'
)

// Every route-table address resolves through the router, and the set matches the sitemap.
const blogRoutes = SITEMAP_ROUTES.filter(route => /^\/blog\/(?!series\/)/.test(route.path)).map(
  route => `${SITE_URL}${route.path}`
)
const missing = blogRoutes.filter(url => !links.includes(url))
const extra = links.filter(url => !blogRoutes.includes(url))
check(missing.length === 0, `the sitemap publishes ${missing.length} articles the feed omits`)
check(extra.length === 0, `the feed carries addresses the sitemap does not publish: ${extra[0]}`)

for (const url of links) {
  const keys = matchViewKeys(url.slice(SITE_URL.length))
  check(
    keys.at(-1) === 'BlogPost',
    `${url} is in the feed and the router answers it with ${keys.at(-1) || 'nothing'}`
  )
}

// RFC 822 dates, newest first.
const RFC_822 = /^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/
for (const date of dates) {
  check(RFC_822.test(date), `"${date}" is not a date an RSS reader parses`)
}
const instants = dates.map(date => Date.parse(date))
check(
  instants.every(instant => Number.isFinite(instant)),
  'an entry carries a date that reads as nothing'
)
check(
  instants.every((instant, index) => index === 0 || instants[index - 1] >= instant),
  'the entries are not newest first'
)
check(
  first('rss/channel/lastBuildDate') === dates[0],
  'the channel dates itself to something other than its newest article'
)

// Output must be stable across renders and timezones, or every deploy reshuffles readers' unread lists.
check(document === renderFeed(), 'two renders of the feed disagree')
{
  const zone = process.env.TZ
  const here = publishedAt('August 29, 2026').toUTCString()
  process.env.TZ = 'Pacific/Kiritimati'
  const away = publishedAt('August 29, 2026').toUTCString()
  process.env.TZ = zone
  check(here === away, `an article dates itself ${here} in one timezone and ${away} in another`)
}

check(!/\p{Extended_Pictographic}/u.test(document), 'the feed carries an emoji')

await finish()

const series = new Set(BLOG_ROUTES.map(route => route.series?.slug).filter(Boolean))
console.log(
  `feed valid: ${items.length} entries across ${series.size} series, ` +
    `${(Buffer.byteLength(document) / 1024).toFixed(1)} KB, newest ${dates[0]}`
)
