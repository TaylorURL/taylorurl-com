// Ranks by which page the query most likely names, not by how often a word appears, so a town page
// that repeats a service's name never outranks the service page.

// Punctuation and spacing fold to one break, so "e-commerce" matches "ecommerce".
const BREAK = /[^a-z0-9]+/g
// Non-global copy: a global regex keeps `lastIndex` between calls and would alternate results.
const IS_BREAK = /[^a-z0-9]/

const fold = value => String(value ?? '').toLowerCase()

const termsOf = query => fold(query).split(BREAK).filter(Boolean)

// The name always outscores the summary: a page is named for what it is.
const LABEL = { whole: 140, leads: 80, word: 60, inside: 40 }
// Slugs often differ from titles (/services/care is "Hosting and Care"), so a typed slug still finds its page.
const SLUG = { whole: 100, leads: 50, word: 40, inside: 20 }
const KEYWORD = { whole: 30, leads: 24, word: 20, inside: 16 }
const SUMMARY = { whole: 14, leads: 12, word: 10, inside: 8 }
const SECTION = 6

// Scored once at the best position: counting hits would reward long summaries.
const scoreField = (field, term, tier) => {
  const at = field.indexOf(term)
  if (at < 0) return 0
  if (at === 0) return field.length === term.length ? tier.whole : tier.leads
  // A hit at a word start is a partial name; mid-word is usually coincidence.
  return IS_BREAK.test(field[at - 1]) ? tier.word : tier.inside
}

const scoreTerm = (entry, term) => {
  const name = scoreField(fold(entry.label), term, LABEL)
  if (name) return name

  const slug = scoreField(fold(entry.slug), term, SLUG)
  if (slug) return slug

  const keyword = (entry.keywords || []).reduce(
    (best, word) => Math.max(best, scoreField(fold(word), term, KEYWORD)),
    0
  )
  if (keyword) return keyword

  const summary = scoreField(fold(entry.summary), term, SUMMARY)
  if (summary) return summary

  return fold(entry.section).includes(term) ? SECTION : 0
}

/** Scores one entry; every typed term must match somewhere or the entry scores 0. */
export function scoreEntry(entry, query) {
  const terms = termsOf(query)
  if (!terms.length) return 0

  let total = 0
  for (const term of terms) {
    const hit = scoreTerm(entry, term)
    if (!hit) return 0
    total += hit
  }

  // Term-by-term scoring cannot see the whole phrase in the name, so it gets a bonus.
  const phrase = fold(query).trim()
  if (phrase.includes(' ') && fold(entry.label).includes(phrase)) total += LABEL.whole

  // On a tie, the shorter name is the more specific answer.
  return total + Math.max(0, 40 - fold(entry.label).length)
}

/**
 * Ranked entries for a query, best first, at most `limit`. Entries are
 * `{ id, kind, section, label, slug, summary, to, href, keywords }`; an optional `weight` is added to every query's score.
 */
export function rankEntries(entries, query, limit = 8) {
  if (!termsOf(query).length) return []

  // Weight is added only after an entry matches, or weighted pages would show for every query.
  const scored = []
  for (const entry of entries) {
    const score = scoreEntry(entry, query)
    if (score > 0) scored.push({ entry, score: score + (entry.weight || 0) })
  }

  return scored
    .sort((a, b) => b.score - a.score || a.entry.label.localeCompare(b.entry.label))
    .slice(0, limit)
    .map(row => row.entry)
}

/** Splits a label into before, matched part and after, so a row can show why it matched. */
export function splitMatch(text, query) {
  const source = String(text ?? '')
  const folded = fold(source)
  const phrase = fold(query).trim()

  // The whole phrase, else the longest term: the shortest could light a stray letter.
  const found = [phrase, ...termsOf(query).sort((a, b) => b.length - a.length)]
    .filter(Boolean)
    .map(candidate => ({ candidate, at: folded.indexOf(candidate) }))
    .find(({ at }) => at >= 0)

  if (!found) return { before: source, hit: '', after: '' }

  return {
    before: source.slice(0, found.at),
    hit: source.slice(found.at, found.at + found.candidate.length),
    after: source.slice(found.at + found.candidate.length),
  }
}
