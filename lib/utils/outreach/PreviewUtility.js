/**
 * Letters of the draft preview chain: a draft site on a taylorurl.com subdomain,
 * three follow-ups, then the draft comes down. Only the first letter carries the
 * proof postscript, and only when a `proof` reading is passed in.
 */

import { firstNameOf } from './FirstNameUtility.js'
import { previewCampaign, proofLine } from '../../services/outreach/ProofService.js'
import { renderPersonalHtml, renderPersonalText } from './OutreachMessageUtility.js'
import { phoneKey, spokenNumber } from './prospects/CallListUtility.js'

/** The parent the preview subdomains hang off. */
export const PREVIEW_HOST = 'taylorurl.com'

export const previewUrl = slug => `https://${slug}.${PREVIEW_HOST}`

const fill = (text, url) => String(text).replaceAll('{url}', url)

/**
 * Letters are written per business on the Pi and filed as `letter` with `version: 2`;
 * a row without a written set is not sent. Follow-up days count from the first letter.
 */

/** Days after the first letter that each follow-up is owed. */
export const PREVIEW_FIRST_DAYS = [3, 8, 18]

/** Days after the first letter that an unclaimed draft comes down. */
export const PREVIEW_LIFETIME_DAYS = 21

/** The name the preview-first letters are sent under. */
export const PREVIEW_FIRST_SENDER = 'Trenton Taylor'

/** Whether this row carries a written preview-first set. */
export function isPreviewFirst(site) {
  const letter = site?.letter
  return (
    letter?.version === 2 &&
    typeof letter.subject === 'string' &&
    Array.isArray(letter.first) &&
    letter.first.length > 0 &&
    Array.isArray(letter.follow_ups) &&
    letter.follow_ups.length === PREVIEW_FIRST_DAYS.length
  )
}

/** The company form on the end of a filed name. */
const COMPANY_FORM =
  /,?\s+(?:LLC|L\.L\.C\.|Inc\.?|Incorporated|Corp\.?|Corporation|Co\.?|Ltd\.?|LP|L\.P\.|PLLC)\.?$/i

/** Words left lower case inside a name being taken out of capitals. */
const SMALL_WORDS = new Set(['and', 'of', 'the', 'for', 'at', 'on', 'in', 'to', 'a', 'an'])

/** Initials long enough to pass for a word, kept in capitals. */
const INITIALS = new Set(['HVAC', 'USA', 'CPA', 'DDS', 'ROV', 'SDVOSB', 'MEP', 'EMS', 'ATV', 'RV'])

/** Short real words, cased like the rest rather than kept as initials. */
const SHORT_WORDS = new Set(
  'air car pet spa bar inn tea ice oil gas bus dog cat art fix pro top one two big new old red hot sun sea bay day way lab law tax kid'.split(
    ' '
  )
)

/**
 * The filed name as a person would write it: drops a trailing "(Town)" and the
 * company form, and takes an all-caps name out of capitals, keeping short initials.
 */
export function spokenName(name) {
  let bare = String(name ?? '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim()
  // "Baytown Plumbing Co LLC" carries two forms, so they come off until none is left.
  for (let last = ''; last !== bare;) {
    last = bare
    bare = bare.replace(COMPANY_FORM, '').trim()
  }
  // A lone all-caps word in a mixed-case name ("CEDARBROOK Insurance Group") is lowered too.
  if (!bare || /[a-z]/.test(bare)) {
    return bare.replace(/\b[A-Z]{5,}\b/g, word =>
      INITIALS.has(word) ? word : word[0] + word.slice(1).toLowerCase()
    )
  }
  return bare
    .split(/(\s+)/)
    .map((word, index) => {
      if (!/[A-Z]/.test(word)) return word
      const lower = word.toLowerCase()
      if (INITIALS.has(word)) return word
      if (index > 0 && SMALL_WORDS.has(lower)) return lower
      if (word.length <= 3 && !SHORT_WORDS.has(lower)) return word
      return lower.replace(/(^|[-'/&])([a-z])/g, (_, mark, letter) => mark + letter.toUpperCase())
    })
    .join('')
}

/** The letter's words with the filed name put the way a person says it. */
function spoken(text, name) {
  const said = spokenName(name)
  if (!name || !said || said === name) return text
  const filed = [
    name,
    String(name)
      .replace(/\s*\([^)]*\)\s*$/, '')
      .trim(),
  ]
  const bare = filed[1]
    .replace(
      /,?\s+(?:LLC|L\.L\.C\.|Inc\.?|Incorporated|Corp\.?|Corporation|Co\.?|Ltd\.?|LP|L\.P\.|PLLC)\.?$/i,
      ''
    )
    .trim()
  let out = String(text)
  for (const form of [...filed, bare]) if (form && form !== said) out = out.replaceAll(form, said)
  return out
}

/**
 * Plain hand-typed wording replaces the Pi's report-style text, keeping only its
 * pictures and load times: a report or compliment reads as a mail merge. Wording
 * varies by business so two owners comparing notes see different emails.
 */

/** A stable pick from a few ways of saying a thing, chosen by the business. */
function pickFor(seed, options) {
  let hash = 0
  for (const char of String(seed ?? '')) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return options[hash % options.length]
}

/** The two load times the Pi measured, as [business site, preview site] in seconds, or null. */
function loadTimes(letter) {
  for (const text of [...(letter.facts ?? []), ...(letter.follow_ups ?? []).flat()]) {
    const both = String(text).match(
      /([0-9]+(?:\.[0-9]+)?)\s*(?:s|seconds)\b[^0-9]{0,80}?(?:new (?:one|site)|taylorurl\.com\/?)[^0-9]{0,40}?([0-9]+(?:\.[0-9]+)?)\s*(?:s|seconds)\b/i
    )
    if (both && Number(both[1]) > Number(both[2])) return [both[1], both[2]]
  }
  return null
}

/**
 * The business as the letters name it, or null where they should say "your
 * business" instead. A name that is really a web address or a listing's
 * keyword string reads as a mail merge however it is cased.
 */
function sayableName(site) {
  const said = spokenName(site.name)
  const odd = !/\s/.test(said) && /^[a-z0-9]+$/.test(said)
  return !said || odd || said.length > 40 || /'s's|\bInc\.\s/.test(said) ? null : said
}

/** The line every follow-up ends on before it is signed; the first letter folds it into its close. */
export const PREVIEW_OFFER = "I'll drive to you and we can talk if you're interested."

/** How every letter is signed above the drawn signature. */
export const PREVIEW_THANKS = 'Thanks,\nTrenton'

/** The number on file for a business, as a person writes it, or null where there is none. */
export function numberOnFile(phone) {
  const ten = phoneKey(phone)
  return ten ? spokenNumber(ten) : null
}

/** First-letter variants; `number` is null when none is on file, and the close asks for one. */
const FIRST_LETTERS = [
  (them, number) => ({
    opening: [
      'My name is Trenton Taylor. I run a web design business in Baytown.',
      `I made a new website for ${them} to show you what I could do for you. Here's the link:`,
    ],
    close: [
      "I'll give you a call soon to introduce myself, and if you're interested, I can drive out to you so we can talk in person.",
      number
        ? `I have ${number} for you. Is that a good number? If not, just let me know.`
        : "What's the best number to reach you?",
    ].join(' '),
  }),
  (them, number) => ({
    opening: [
      `I'm Trenton, a web designer in Baytown. I put together a new website for ${them} using the info and photos from your current site and Google listing.`,
    ],
    close: [
      "Take a look when you get a chance. I'd like to call in the next few days to introduce myself, and if you like what you see, I'll drive out to you so we can talk it over.",
      number
        ? `Is ${number} the best number to reach you? If not, just let me know a better one.`
        : "What's the best number to reach you?",
    ].join(' '),
  }),
  (them, number) => ({
    opening: [
      `This is Trenton Taylor. I do websites for businesses around Baytown and Houston, and I built a sample site for ${them} that I wanted you to see.`,
    ],
    close: [
      "I'll call you in the next week or so to introduce myself. If you're interested after that, I'll drive to you and we can sit down and talk.",
      number
        ? `The number I have is ${number}. Is that a good one? If not, let me know.`
        : "What's the best number to reach you?",
    ].join(' '),
  }),
]

function handTyped(site, nth, email, phone) {
  const { letter } = site
  const them = sayableName(site) ?? 'your business'
  const seed = site.slug
  const first = firstNameOf(email)
  const hi = first ? `Hi ${first},` : 'Hi,'
  const has = key => Boolean(letter.images?.[key]?.src)
  const signed = [PREVIEW_OFFER, PREVIEW_THANKS]
  if (nth < 0) {
    if (!has('hero')) return null
    const { opening, close } = pickFor(seed, FIRST_LETTERS)(them, numberOnFile(phone))
    return [hi, ...opening, '{image:hero}', '{link}', close, PREVIEW_THANKS]
  }
  if (nth === 0) {
    if (!has('phones')) return null
    return [
      hi,
      pickFor(seed, [
        `I wanted to follow up on the website I sent you a few days ago. Here's how it looks on a phone:`,
        `I'm following up on the website I made for ${them}. Here's what it looks like on a phone:`,
      ]),
      '{image:phones}',
      '{link}',
      ...signed,
    ]
  }
  if (nth === 1) {
    const times = loadTimes(letter)
    if (!times || !has('speed')) {
      return [
        hi,
        `I wanted to check in again about the website I built for ${them}. You can still see it here: {url}`,
        ...signed,
      ]
    }
    const [theirs, ours] = times
    return [
      hi,
      ...pickFor(seed, [
        [
          `I ran your current website through Google's speed test. On a phone it took ${theirs} seconds to load. The one I built for you loads in ${ours}.`,
          '{image:speed}',
          'You can still see it here: {url}',
        ],
        [
          `One more thing I wanted to show you. Google's speed test has your current website loading in ${theirs} seconds on a phone. The new one I built loads in ${ours}.`,
          '{image:speed}',
          "Here's the link again: {url}",
        ],
      ]),
      ...signed,
    ]
  }
  if (nth === 2) {
    return [
      hi,
      pickFor(seed, [
        `I'll be taking down the website I made for ${them} on Friday. If you'd like me to keep it up, just reply and let me know.`,
        `This is my last email about the website I built for ${them}. I'm planning to take it down on Friday. If you want me to leave it up, just reply and let me know.`,
      ]),
      ...signed,
    ]
  }
  return null
}

const IMAGE_TOKEN = /^\{image:([a-z0-9_-]+)\}$/i

/**
 * Turns one written paragraph into the block the personal renderer draws.
 * `{image:key}` is that picture, `{link}` is the preview's address on its own
 * line, and `{url}` inside a sentence is the address itself.
 */
function blockOf(paragraph, url, images) {
  const text = String(paragraph).trim()
  const picture = text.match(IMAGE_TOKEN)
  if (picture) {
    const image = images?.[picture[1]]
    if (!image?.src) throw new Error(`the letter names a picture it does not carry: ${picture[1]}`)
    return {
      image: { src: image.src, href: url, alt: image.alt || '', width: image.width || 560 },
    }
  }
  if (text === '{link}') return { link: url }
  const lead = text.match(/^(.*?)\{url\}$/)
  if (lead && !lead[1].includes('{url}')) return { link: url, lead: lead[1] }
  return { text: fill(text, url) }
}

/**
 * Renders one preview-first letter as text and html. The postscript is read at
 * draft time since letters are filed days before they go.
 *
 * @param {object} site Row from `preview_sites` carrying a version 2 `letter`.
 * @param {number} nth -1 for the first letter, 0 onward for each follow-up.
 * @param {{track: string, prior?: {subject: string}, proof?: object, email?: string|null,
 *   phone?: string|null}} context `phone` is the business's number on file, which the
 *   first letter reads out.
 */
export function previewFirstLetter(
  site,
  nth,
  { track, prior = null, proof = null, origin, email = null, phone = null }
) {
  if (!isPreviewFirst(site)) throw new Error(`${site?.slug} carries no preview-first letter`)
  const url = previewUrl(site.slug)
  const { letter } = site
  const written = nth < 0 ? letter.first : letter.follow_ups[nth]
  if (!Array.isArray(written) || !written.length) {
    throw new Error(`${site.slug} has no follow-up ${nth + 1} written`)
  }
  const paragraphs =
    handTyped(site, nth, email, phone) ?? written.map(paragraph => spoken(paragraph, site.name))
  // A thread that began under another subject keeps it, so a follow-up still
  // lands under the letter it follows.
  const opening = `New website for ${sayableName(site) ?? 'your business'}`
  const base = String(prior?.subject || opening).replace(/^Re:\s*/i, '')
  const subject = nth < 0 ? opening : `Re: ${base}`
  const message = {
    subject,
    blocks: paragraphs.map(paragraph => blockOf(paragraph, url, letter.images)),
    track,
    origin,
    postscript: proofLine(proof, {
      campaign: previewCampaign(nth, PREVIEW_FIRST_DAYS),
      nth,
    }),
  }
  return { subject, text: renderPersonalText(message), html: renderPersonalHtml(message) }
}
