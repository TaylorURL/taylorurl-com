// Reads new Texas companies from the Comptroller's active franchise taxpayer list (Socrata, no key).
// The list runs about two weeks behind filings, so each run re-reads days it has already seen.

export const FILINGS_ENDPOINT = 'https://data.texas.gov/resource/9cir-efmm.json'

// Socrata serves up to 50,000 rows in one request.
export const PAGE_SIZE = 10_000

// Days re-read behind the cursor, because late filings fill in old days.
export const REREAD_DAYS = 7

export const FIRST_RUN_DAYS = 21

const SUFFIXES = new Set([
  'llc',
  'l',
  'c',
  'inc',
  'incorporated',
  'corp',
  'corporation',
  'co',
  'company',
  'ltd',
  'limited',
  'pllc',
  'pc',
  'lp',
  'llp',
  'plc',
  'the',
])

/** A name's identifying words, lowercased, without the legal suffix: "STINKY'S COOKIES, L.L.C." gives stinkys, cookies. */
export function nameWords(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(word => word && !SUFFIXES.has(word))
}

/** The name run together as a domain would spell it, or null if too little is left. */
export function slugOf(name) {
  const words = nameWords(String(name ?? '').replace(/&/g, ' '))
  const slug = words.join('')
  return slug.length >= 4 && slug.length <= 60 ? slug : null
}

const SMALL = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to'])

// Short words (three letters or fewer) not in this list are read as initials, like EKG or DFW.
const SHORT_WORDS = new Set([
  'a',
  'ace',
  'act',
  'add',
  'age',
  'aid',
  'air',
  'all',
  'am',
  'an',
  'and',
  'ant',
  'any',
  'ape',
  'arc',
  'are',
  'ark',
  'arm',
  'art',
  'as',
  'ash',
  'at',
  'ate',
  'axe',
  'bad',
  'bag',
  'bar',
  'bay',
  'be',
  'bed',
  'bee',
  'best',
  'big',
  'bin',
  'bit',
  'bow',
  'box',
  'boy',
  'bud',
  'bug',
  'bus',
  'but',
  'buy',
  'by',
  'cab',
  'can',
  'cap',
  'car',
  'cat',
  'co',
  'cow',
  'cry',
  'cub',
  'cup',
  'cut',
  'dad',
  'day',
  'den',
  'dew',
  'die',
  'dig',
  'dip',
  'do',
  'doc',
  'dog',
  'dot',
  'dry',
  'due',
  'dug',
  'ear',
  'eat',
  'egg',
  'elk',
  'elm',
  'end',
  'era',
  'eve',
  'eye',
  'fab',
  'fan',
  'far',
  'fat',
  'fed',
  'fee',
  'few',
  'fig',
  'fin',
  'fir',
  'fit',
  'fix',
  'fly',
  'fog',
  'for',
  'fox',
  'fry',
  'fun',
  'fur',
  'gal',
  'gap',
  'gas',
  'gem',
  'get',
  'go',
  'god',
  'got',
  'gum',
  'gun',
  'guy',
  'gym',
  'had',
  'ham',
  'has',
  'hat',
  'hay',
  'he',
  'hen',
  'her',
  'hey',
  'hi',
  'hid',
  'him',
  'hip',
  'his',
  'hit',
  'hog',
  'hop',
  'hot',
  'how',
  'hub',
  'hue',
  'hug',
  'hut',
  'ice',
  'icy',
  'if',
  'ill',
  'in',
  'ink',
  'inn',
  'is',
  'it',
  'its',
  'ivy',
  'jam',
  'jar',
  'jaw',
  'jay',
  'jet',
  'job',
  'jog',
  'joy',
  'jug',
  'keg',
  'key',
  'kid',
  'kin',
  'kit',
  'lab',
  'lad',
  'lap',
  'law',
  'lay',
  'leg',
  'let',
  'lid',
  'lie',
  'lip',
  'lit',
  'log',
  'lot',
  'low',
  'mad',
  'man',
  'map',
  'mat',
  'max',
  'may',
  'me',
  'men',
  'met',
  'mix',
  'mob',
  'mom',
  'mop',
  'mud',
  'mug',
  'my',
  'nap',
  'net',
  'new',
  'nod',
  'nor',
  'not',
  'now',
  'nut',
  'oak',
  'oar',
  'odd',
  'of',
  'off',
  'oil',
  'old',
  'on',
  'one',
  'or',
  'orb',
  'ore',
  'our',
  'out',
  'owl',
  'own',
  'pad',
  'pal',
  'pan',
  'pat',
  'paw',
  'pay',
  'pea',
  'peg',
  'pen',
  'pep',
  'per',
  'pet',
  'pie',
  'pig',
  'pin',
  'pit',
  'pod',
  'pop',
  'pot',
  'pro',
  'pub',
  'pug',
  'pup',
  'put',
  'rag',
  'ram',
  'ran',
  'rap',
  'rat',
  'raw',
  'ray',
  'red',
  'rib',
  'rid',
  'rig',
  'rim',
  'rip',
  'rod',
  'row',
  'rub',
  'rug',
  'run',
  'rye',
  'sad',
  'sap',
  'sat',
  'saw',
  'say',
  'sea',
  'see',
  'set',
  'sew',
  'she',
  'shy',
  'sip',
  'sir',
  'sit',
  'six',
  'ski',
  'sky',
  'sly',
  'so',
  'sod',
  'son',
  'soy',
  'spa',
  'spy',
  'sub',
  'sum',
  'sun',
  'tab',
  'tag',
  'tan',
  'tap',
  'tar',
  'tea',
  'ten',
  'the',
  'tie',
  'tin',
  'tip',
  'to',
  'toe',
  'ton',
  'too',
  'top',
  'toy',
  'try',
  'tub',
  'tug',
  'two',
  'up',
  'urn',
  'us',
  'use',
  'van',
  'vet',
  'via',
  'vow',
  'wag',
  'war',
  'was',
  'wax',
  'way',
  'we',
  'web',
  'wed',
  'wet',
  'who',
  'why',
  'wig',
  'win',
  'wit',
  'won',
  'woo',
  'wow',
  'yak',
  'yam',
  'yes',
  'yet',
  'you',
  'zen',
  'zip',
  'zoo',
])

const INITIALS = new Set([
  'hvac',
  'usa',
  'atx',
  'htx',
  'dfw',
  'satx',
  'setx',
  'ceo',
  'cpa',
  'mep',
  'diy',
  'ai',
  'it',
])

function isInitials(word) {
  const letters = word.replace(/[^a-z]/gi, '').toLowerCase()
  if (!letters) return false
  if (/\d/.test(word) || !/[aeiouy]/.test(letters)) return true
  if (INITIALS.has(letters)) return true
  return letters.length <= 3 && !SHORT_WORDS.has(letters)
}

/** The register's all-caps name in title case without the legal suffix; initials keep their capitals. */
export function displayName(name) {
  const raw = String(name ?? '')
    .replace(
      /[,.\s]+(?:l\.?\s?l\.?\s?c\.?|inc\.?|incorporated|corp\.?|corporation|co\.?|ltd\.?|limited|p\.?l\.?l\.?c\.?|p\.?c\.?|l\.?p\.?|l\.?l\.?p\.?)\s*$/i,
      ''
    )
    .replace(/[,\s]+$/, '')
    .trim()
  const words = raw.split(/\s+/).filter(Boolean)
  return words
    .map((word, index) => {
      const lower = word.toLowerCase()
      if (index > 0 && SMALL.has(lower)) return lower
      if (isInitials(word)) return word.toUpperCase()
      return lower.replace(/(^|[-/(])([a-z])/g, (_, lead, letter) => lead + letter.toUpperCase())
    })
    .join(' ')
}

/** The day a run starts reading from, as YYYY-MM-DD. */
export function readFrom(cursor, now = new Date()) {
  const day = 24 * 60 * 60 * 1000
  const base = cursor
    ? new Date(`${cursor}T00:00:00Z`).getTime() - REREAD_DAYS * day
    : now.getTime() - FIRST_RUN_DAYS * day
  return new Date(base).toISOString().slice(0, 10)
}

/** The query URL for one page of companies chartered on or after a day. */
export function filingsUrl(since, offset = 0) {
  const params = new URLSearchParams({
    $where: `sos_charter_date >= '${since}T00:00:00'`,
    $order: 'sos_charter_date, taxpayer_number',
    $limit: String(PAGE_SIZE),
    $offset: String(offset),
  })
  return `${FILINGS_ENDPOINT}?${params}`
}

/** One register row as a lead, or null when it has no number or no name. */
export function leadOf(row) {
  const number = String(row?.taxpayer_number ?? '').trim()
  const name = String(row?.taxpayer_name ?? '').trim()
  if (!number || !name) return null
  return {
    taxpayer_number: number,
    sos_file_number: row.secretary_of_state_sos_or_coa_file_number ?? null,
    name,
    org_type: row.taxpayer_organizational_type ?? null,
    formed_on: row.sos_charter_date ? String(row.sos_charter_date).slice(0, 10) : null,
    address: row.taxpayer_address ?? null,
    city: row.taxpayer_city ?? null,
    state: row.taxpayer_state ?? null,
    zip: row.taxpayer_zip ?? null,
    slug: slugOf(name),
  }
}
