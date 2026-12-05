/**
 * What an inbound reply asks for, out of the words its sender actually typed.
 *
 * The outbound message tells the recipient to reply and say so, which makes
 * the reply the opt-out channel and its text the only record of the request.
 * CAN-SPAM allows ten business days to honour one and no allowance at all for
 * one that arrived, was filed and was never acted on, so the reading happens
 * here and the suppression that follows it happens without a person in the
 * middle.
 *
 * Only new text is tested. A mail client answers by quoting the message it is
 * answering, and the quoted copy carries the outbound footer offering the
 * opt-out, so a warm reply that quotes the message whole reads as a request to
 * stop unless the quoted part is cut first. Two cuts take it: lines a client
 * marked with '>', and everything from the attribution line a client writes
 * above the copy it quotes.
 *
 * A reply written underneath the quoted copy leaves nothing above that
 * attribution. Cutting there answers with an empty string and therefore no
 * opt-out at all, so the whole body with its marked lines removed is tested
 * instead. Reading one quoted opt-out as a real one costs a single prospect;
 * missing a real one is a violation, and the two are not the same size.
 */

/** Characters of a reply read, which is far past where an opt-out is written. */
const TEXT_LIMIT = 20_000

/** Lines an attribution is allowed to wrap across before it stops being one. */
const ATTRIBUTION_LINES = 3

/** A line a mail client marked as quoted. */
const QUOTED_LINE = /^\s*>/

/** The separator a client writes in place of an attribution. */
const ORIGINAL_MESSAGE = /^\s*(?:-{2,}\s*original message\s*-{2,}|_{10,})\s*$/i

/** The opening of the line a client writes above the copy it is quoting. */
const ATTRIBUTION_START = /^\s*on\b/i

/** The close of that same line, which can sit two lines further down. */
const ATTRIBUTION_END = /\bwrote:/i

/**
 * The phrases that ask for no further contact.
 *
 * Each is a phrase somebody types on purpose rather than a word that turns up
 * by accident. 'remove' on its own belongs to a question about removing a
 * page as readily as to an opt-out, so the pattern carrying it demands the
 * word after it. The patterns read a lowercased copy with curly punctuation
 * flattened, which makes 'don't', 'dont' and 'do not' one shape, and none of
 * them crosses a line break, which keeps a phrase from being assembled out of
 * two separate sentences.
 */
export const OPT_OUT_PATTERNS = [
  /\bun-?subscribe\b/,
  /\bopt[- ]?out\b/,
  /\b(?:please\s+)?(?:remove|delete)\s+(?:me|us|my|our|this)\b/,
  /\btake\s+(?:me|us|my|our)\b[^\n]*\b(?:off|out)\b/,
  /\b(?:off|out\s+of)\s+(?:your|the|this)\s+(?:mailing\s+|email\s+|e-mail\s+|contact\s+)?(?:list|database)\b/,
  /\bstop\s+(?:emailing|e-mailing|emails?|e-mails?|contacting|sending|messaging|reaching|soliciting)\b/,
  /\b(?:do\s*n(?:o|')?t|never|quit|cease)\s+(?:contact|contacting|email|emailing|e-mail|message|messaging|write|writing|reach|solicit|soliciting)\b/,
  /\bno\s+(?:more|further)\s+(?:emails?|e-mails?|messages?|contact|solicitation)\b/,
  /\bnot\s+interested\b/,
  /\bno\s+thank(?:s|\s+you)\b/,
  /\bleave\s+(?:me|us)\s+alone\b/,
  /\blose\s+(?:my|this)\s+(?:address|email|e-mail|number)\b/,
  /\bstop\s+it\b/,
]

/**
 * Replies that are one word long.
 *
 * A reply carrying nothing but a command is the plainest opt-out there is, and
 * a phrase pattern cannot read it: 'stop' on its own has nothing after it to
 * anchor against, and reading 'stop' anywhere in a sentence would take 'stop
 * by the shop next week' with it.
 */
export const BARE_OPT_OUTS = new Set(['stop', 'unsubscribe', 'remove', 'delete', 'opt out'])

/** Text with its case, curly punctuation and invisible characters flattened. */
function normalise(value) {
  return String(value ?? '')
    .slice(0, TEXT_LIMIT)
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .toLowerCase()
}

/** Where the quoted copy begins, or -1 when the reply quotes nothing. */
function quoteStart(lines) {
  for (let index = 0; index < lines.length; index += 1) {
    if (ORIGINAL_MESSAGE.test(lines[index])) return index
    if (!ATTRIBUTION_START.test(lines[index])) continue
    if (ATTRIBUTION_END.test(lines.slice(index, index + ATTRIBUTION_LINES).join(' '))) return index
  }
  return -1
}

/** Every line a client did not mark as quoted. */
const unquoted = lines =>
  lines
    .filter(line => !QUOTED_LINE.test(line))
    .join('\n')
    .trim()

/**
 * The part of a reply its sender typed.
 *
 * The text above the attribution is the answer wherever there is any. Where
 * there is none the sender wrote underneath the quoted copy, and the body
 * minus its marked lines is all there is to read.
 */
export function newText(body) {
  const lines = String(body ?? '')
    .slice(0, TEXT_LIMIT)
    .split(/\r?\n/)
  const cut = quoteStart(lines)
  const above = unquoted(cut === -1 ? lines : lines.slice(0, cut))
  return above || unquoted(lines)
}

/**
 * Whether a reply asks for no further contact, and the phrase that says so.
 *
 * The phrase travels with the answer because it is the whole record of why an
 * address was suppressed, and a suppression nothing accounts for is one
 * nothing can undo.
 */
export function readOptOut(body) {
  const text = normalise(newText(body))
  if (!text) return { optOut: false, phrase: null }

  const bare = text
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (BARE_OPT_OUTS.has(bare)) return { optOut: true, phrase: bare }

  for (const pattern of OPT_OUT_PATTERNS) {
    const found = pattern.exec(text)
    if (found) return { optOut: true, phrase: found[0].replace(/\s+/g, ' ').trim() }
  }

  return { optOut: false, phrase: null }
}
