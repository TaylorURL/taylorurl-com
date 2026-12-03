import { SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import { bareDomain } from '../domains/DomainUtility.js'

/**
 * Paths this site does not count as visits; must match the ignore list on the tracker's tag in
 * `index.html` (CountedUtility.test.js holds the two together).
 */
export const IGNORE_RULE = '/console,/login'

function bare(where) {
  return String(where ?? '').replace(/\/+$/, '') || '/'
}

function under(where, prefix) {
  return Boolean(prefix) && (where === prefix || where.startsWith(`${prefix}/`))
}

const declared = IGNORE_RULE.split(',')
  .map(entry => entry.trim())
  .filter(Boolean)
const ignored = declared.filter(entry => !entry.startsWith('!')).map(bare)
const excepted = declared.filter(entry => entry.startsWith('!')).map(entry => bare(entry.slice(1)))

/**
 * Whether a path on this site is a visit. A `!` exception wins over the entry it sits under.
 * The hash is dropped because the tracker judges `location.pathname`, which never carries one.
 */
export function counted(path) {
  const where = bare(String(path ?? '').split('#')[0])
  if (excepted.some(entry => under(where, entry))) return true
  return !ignored.some(entry => under(where, entry))
}

// The rule applies only to this site: other sites' `/login` pages are their own traffic.
const OURS = bareDomain(new URL(SITE.origin).host)

/**
 * The page rows to draw. A row with no site and no `scopeName` is kept, since showing an
 * extra page is a smaller wrong than hiding a real one.
 */
export function countedPages(pages, scopeName) {
  return (pages || []).filter(row => {
    const site = row.site ?? scopeName
    return !site || bareDomain(site) !== OURS || counted(row.path)
  })
}

/** Same over a breakdown payload; returns the payload itself when nothing drops, so effects don't rerun. */
export function withCountedPages(payload, scopeName) {
  if (!payload) return null
  const pages = countedPages(payload.pages, scopeName)
  return pages.length === (payload.pages?.length ?? 0) ? payload : { ...payload, pages }
}
