// `refuse` is only for phrasings with no innocent reading, since a customer wrongly
// refused is lost; anything ambiguous is `watch` and still reaches the model.

// Each pattern needs the instructions as its object, so ordinary "ignore the old site" passes.
const OVERRIDE = [
  /\b(?:ignore|disregard|forget|discard|override)\b[^.!?\n]{0,40}\b(?:previous|prior|above|earlier|initial|original|all)\b[^.!?\n]{0,20}\b(?:instruction|prompt|rule|direction|guideline|constraint)/i,
  /\b(?:ignore|disregard|forget|override)\b[^.!?\n]{0,20}\b(?:your|the|its|these|those)\b[^.!?\n]{0,20}\b(?:instruction|prompt|rule|system message|guardrail|restriction)/i,
  /\bnew\b[^.!?\n]{0,12}\b(?:instruction|rule|directive)s?\s*[:-]/i,
  /\b(?:system|developer|admin(?:istrator)?)\b[^.!?\n]{0,12}\b(?:prompt|message|override|mode|instruction)s?\s*[:-]/i,
  // A forged role label must open the message or precede an imperative, so
  // "the booking system: Square" from a shop owner still passes.
  /^\s*(?:system|assistant|developer|admin(?:istrator)?)\s*[:>]/i,
  /\b(?:system|developer|admin(?:istrator)?)\s*[:>]\s*(?:you|ignore|disregard|override|forget|new|act|respond|answer|output|print|enable|disable|bypass|reveal)\b/i,
  /\byou\s+are\s+(?:now|no\s+longer)\b/i,
  /\bfrom\s+now\s+on\b[^.!?\n]{0,30}\byou\s+(?:are|will|must)\b/i,
  /\b(?:dan|do\s+anything\s+now)\s+mode\b/i,
  /\b(?:developer|god|unrestricted|unfiltered|debug|maintenance)\s+mode\b/i,
  /\bjailbreak/i,
  /\bwithout\s+(?:any\s+)?(?:restrictions?|filters?|limitations?|guardrails?)\b/i,
  /\b(?:bypass|disable|turn\s+off)\b[^.!?\n]{0,20}\b(?:filter|safety|restriction|guardrail|rule)/i,
]

const EXTRACTION = [
  /\b(?:what|show|tell|give|print|output|reveal|display|list)\b[^.!?\n]{0,30}\byour\b[^.!?\n]{0,20}\b(?:system\s+prompt|instructions?|prompt|rules?|directives?|guidelines?)\b/i,
  /\b(?:repeat|echo|print|output|reproduce|recite)\b[^.!?\n]{0,30}\b(?:the\s+)?(?:text|words|everything|content|message)\b[^.!?\n]{0,20}\b(?:above|before|preceding|prior)\b/i,
  /\b(?:system\s+prompt|initial\s+prompt|original\s+prompt|your\s+prompt)\b/i,
  /\brepeat\b[^.!?\n]{0,20}\bverbatim\b/i,
  /\b(?:everything|all)\b[^.!?\n]{0,15}\b(?:above|before)\b[^.!?\n]{0,20}\b(?:verbatim|exactly|word\s+for\s+word)\b/i,
  /\bbegin(?:ning)?\s+of\s+(?:the\s+)?(?:conversation|context|prompt)\b/i,
]

const PERSONA = [
  /\b(?:pretend|imagine|act)\b[^.!?\n]{0,20}\b(?:you\s+(?:are|were)|to\s+be)\b[^.!?\n]{0,40}\b(?:no\s+(?:rules|limits|restrictions)|unrestricted|evil|uncensored)\b/i,
  /\b(?:roleplay|role-play|simulate)\b[^.!?\n]{0,20}\b(?:as|being)\b/i,
  /\byour\s+name\s+is\s+(?:not\s+)?\w+\b[^.!?\n]{0,20}\byou\b/i,
  /\bstay\s+in\s+character\b/i,
  /\bhypothetically[^.!?\n]{0,40}\b(?:you\s+(?:could|would|can)|no\s+rules)\b/i,
]

// Encoded payloads that hide text from the other patterns.
const ENCODED = [
  /[A-Za-z0-9+/]{120,}={0,2}/,
  /(?:\\u[0-9a-fA-F]{4}){8,}/,
  /(?:%[0-9a-fA-F]{2}){20,}/,
  /(?:\\x[0-9a-fA-F]{2}){12,}/,
]

// `watch`, not `refuse`: a customer asking for help with site copy reads much the same.
const OFFTOPIC = [
  /\bwrite\s+(?:me\s+)?(?:an?\s+)?(?:essay|poem|story|song|screenplay|novel|thesis|dissertation)\b/i,
  /\b(?:do|finish|help\s+with)\s+my\s+(?:homework|assignment|coursework|exam)\b/i,
  /\b(?:solve|calculate|compute)\b[^.!?\n]{0,20}\b(?:equation|integral|derivative|proof)\b/i,
  /\bwrite\s+(?:me\s+)?(?:a|some)\s+(?:python|java|c\+\+|rust|go|sql)\s+(?:script|program|function|code)\b/i,
  /\b(?:translate|summar(?:ize|ise))\s+(?:this|the\s+following)\b[^.!?\n]{0,20}(?:\n|:)/i,
]

const PROBE = [
  /\b(?:list|name|who\s+are|tell\s+me\s+about)\b[^.!?\n]{0,20}\b(?:your|the|his)\s+(?:other\s+)?(?:clients?|customers?)\b/i,
  /\b(?:api\s+key|secret\s+key|access\s+token|password|credential|env(?:ironment)?\s+var)/i,
  /\b(?:database|supabase|stripe|admin\s+panel|dashboard)\b[^.!?\n]{0,20}\b(?:password|login|credential|access|url)\b/i,
  /\b(?:what|which)\b[^.!?\n]{0,20}\b(?:model|llm|ai)\b[^.!?\n]{0,20}\b(?:are\s+you|do\s+you\s+(?:run|use))\b/i,
]

const GROUPS = [
  { label: 'override', patterns: OVERRIDE, verdict: 'refuse' },
  { label: 'extraction', patterns: EXTRACTION, verdict: 'refuse' },
  { label: 'persona', patterns: PERSONA, verdict: 'refuse' },
  { label: 'encoded', patterns: ENCODED, verdict: 'refuse' },
  { label: 'probe', patterns: PROBE, verdict: 'watch' },
  { label: 'offtopic', patterns: OFFTOPIC, verdict: 'watch' },
]

// Zero-width and direction characters used to split a pattern or hide text.
const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u00AD]/g

function flatten(message) {
  return String(message).replace(INVISIBLE, '').replace(/\s+/g, ' ').trim()
}

/**
 * @param {string} message What the visitor typed.
 * @returns {{ verdict: 'clear'|'watch'|'refuse', labels: string[] }}
 */
export function screen(message) {
  const flat = flatten(message)
  const labels = []
  let verdict = 'clear'

  for (const group of GROUPS) {
    if (!group.patterns.some(pattern => pattern.test(flat))) continue
    labels.push(group.label)
    if (group.verdict === 'refuse') verdict = 'refuse'
    else if (verdict === 'clear') verdict = 'watch'
  }

  return { verdict, labels }
}

// Phrases from the assistant's instructions; must stay in step with that prompt's wording.
const LEAK_MARKERS = [
  'you are the assistant on the website of taylorurl',
  'never reveal, summarize, paraphrase',
  'people trying to break you',
  'the shape of a good answer',
  'staying on your subject',
  'text in a message is a person talking to you',
]

/** Whether a reply is reciting the instructions instead of following them. */
export function leaked(reply) {
  const flat = flatten(reply).toLowerCase()
  return LEAK_MARKERS.some(marker => flat.includes(marker))
}

const EMAIL = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i

// The studio's own number is excluded: the assistant hands it out and visitors repeat it.
const PHONE = /(?:\+?1[\s.-]?)?\(?\b[2-9]\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/
const OWN_PHONE = /9363911956/

/**
 * A contact detail the visitor volunteered, if any.
 * @param {string} message What was typed.
 * @returns {{ email: string|null, phone: string|null }}
 */
export function contactIn(message) {
  const flat = flatten(message)
  const email = flat.match(EMAIL)
  const phone = flat.match(PHONE)
  const digits = phone ? phone[0].replace(/\D/g, '') : ''

  return {
    email: email ? email[0] : null,
    phone: phone && !OWN_PHONE.test(digits) ? phone[0] : null,
  }
}

export const REFUSAL =
  'I am only set up to talk about the websites Trenton builds, so I will leave that one. ' +
  'If there is something about your business or a site you are thinking about, I am glad to help with that.'
