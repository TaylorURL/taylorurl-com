/**
 * The letters the sender can open with, and which businesses each is for.
 *
 * A variant is one letter: the subject, the marker, the lines under the
 * greeting, the figure, the paragraphs after it and the closing line. That is
 * the whole of what one message says that another does not. Everything around
 * it - the greeting, the client work, the tracked images, the unsubscribe URL
 * and the footer - is assembled once by `compose` in api/outreach/send.js and
 * rendered twice by lib/outreach/message.js, so a letter carries none of it
 * and cannot break any of it.
 *
 * The words live under lib/outreach/openers/, one file per letter, and this
 * file is the registry that lists them. Adding a letter is a file there and a
 * line here: the line says what the letter is called, which segment it is
 * written for, in the words lib/outreach/segments.js uses, what it needs off
 * the row before it can be opened, and where it may be sent. `needs` names
 * columns of the candidate read in lib/outreach/queue.js, and a row missing
 * one is never handed to the letter, whatever segment the row was filed under.
 * `when` is a further test on the row for a letter that is only ever right for
 * some of its segment, with `condition` saying the same thing in words for the
 * console.
 *
 * An id is stored on every message sent under it, so an id is never renamed
 * and never given to a second letter. A letter that has had its day is paused
 * rather than deleted, and the rows it wrote keep saying what they were.
 *
 * `status` and `weight` are the defaults a letter ships with. What the console
 * has set them to is read from the database and laid over these at the moment
 * a message is chosen, so the registry stays a fact about the code and the
 * settings stay a fact about the deployment.
 *
 * `pickVariant` is the one place a business is given its letter. It reads the
 * segment, the gates and the weights, and it takes the roll as an argument
 * rather than drawing one, so the choice is a function of what it was handed
 * and a check script can walk every branch of it.
 *
 * A letter also has a `step`: 1 for a first letter, and 2 upward for the
 * follow-ups that go to a business a few days after each one before, until
 * it replies, asks to stop, bounces, or no letter is registered for the next
 * step. A step is chosen the way a first letter is, among the live letters
 * registered for that segment and that step, by weight, and a follow-up is
 * handed the message before it so it can thread under it.
 *
 * Beside the letters stands one holdout per segment: a slice given no message
 * and sent nothing, recorded under an id of its own so the queue leaves it
 * alone and the results can count it. It weighs nothing until the console says
 * otherwise, so shipping it changes what nobody receives. A holdout is drawn
 * at the first step alone: a business held out of a segment gets no chain.
 *
 * Strings and pure functions only. The console imports this to show the
 * registry, and a server dependency here would break that bundle.
 */

import { coverOpener } from './openers/cover.js'
import { groundOpener } from './openers/ground.js'
import { holdingOpener } from './openers/holding.js'
import { lastOpener } from './openers/last.js'
import { lowestOpener } from './openers/lowest.js'
import { nearbyOpener } from './openers/nearby.js'
import { siteOpener } from './openers/presence.js'
import { searchOpener, searchShort } from './openers/search.js'
import { speedOpener } from './openers/speed.js'
import { segmentOf } from './segments.js'

// The two openers the sender has always used, reachable from here as they
// were before the letters moved into files of their own.
export { siteOpener, speedOpener }

/** The states a variant can be in. Only a live one is ever chosen. */
export const VARIANT_STATUSES = Object.freeze(['live', 'paused', 'draft'])

/** One descriptor, frozen, with the defaults a letter ships with filled in. */
function variant({
  id,
  name,
  about,
  segment,
  needs,
  open,
  step = 1,
  when = null,
  condition = null,
  status = 'live',
  weight = 1,
}) {
  return Object.freeze({
    id,
    name,
    about,
    segment,
    step,
    status,
    weight,
    needs: Object.freeze([...needs]),
    when,
    condition,
    open,
  })
}

/** The step a registry entry sends at, which is the first where it says nothing. */
export const stepOf = entry => entry.step ?? 1

/** The segments a measured site can read as, in the order the console lists them. */
const MEASURED = ['slow-site', 'fair-site', 'sound-site']

/**
 * The letters written for a measured site.
 *
 * Each is registered once per scored segment, under an id that names both,
 * because the same words land differently on a site that scored 30 and one
 * that scored 95, and a result kept per id is a result kept per conversation.
 * A new letter for measured sites is one entry here, and it is registered for
 * all three segments at once.
 */
const READINGS = [
  {
    suffix: 'audit',
    name: 'Speed Reading',
    about: 'Opens on the mobile speed score, out of 100.',
    needs: ['audit_score'],
    open: speedOpener,
  },
  {
    suffix: 'search',
    name: 'Search Reading',
    about: 'Opens on the SEO score, the checks Google reads before it can show a page.',
    needs: ['seo_score'],
    open: searchOpener,
    when: searchShort,
    condition: 'the SEO score is under 90',
  },
  {
    suffix: 'holding',
    name: 'Holding Up',
    about: 'Asks whether the site is still doing its job, then gives the speed score.',
    needs: ['audit_score'],
    open: holdingOpener,
  },
  {
    suffix: 'lowest',
    step: 2,
    name: 'Lowest Mark',
    about: 'Names the one mark on the report to start with.',
    needs: ['audit_score'],
    open: lowestOpener,
  },
  {
    suffix: 'nearby',
    step: 3,
    name: 'Nearby Work',
    about: 'Points at a site built for a business like theirs.',
    needs: [],
    open: nearbyOpener,
  },
  {
    suffix: 'last',
    step: 4,
    name: 'Last Note',
    about: 'A short last note, with a one-word way to say later.',
    needs: [],
    open: lastOpener,
  },
]

/**
 * Every variant there is, in the order the console lists them.
 *
 * A business nothing has measured has no entry: there is no reading to open
 * on, and the gate on `audit_score` would refuse it anyway.
 */
export const VARIANTS = Object.freeze([
  variant({
    id: 'no-site-listing',
    name: 'Web Presence',
    about: 'Says the listing points at a page on a platform, not a site of their own.',
    segment: 'no-site',
    needs: [],
    open: (prospect, where) => siteOpener(prospect, where),
  }),
  variant({
    id: 'no-site-ground',
    name: 'Own Ground',
    about: 'Names the platform and says the page belongs to it, not to them.',
    segment: 'no-site',
    needs: [],
    open: (prospect, where) => groundOpener(prospect, where),
  }),
  variant({
    id: 'no-site-cover',
    step: 2,
    name: 'What It Covers',
    about: 'Says in a paragraph what a site of their own would hold.',
    segment: 'no-site',
    needs: [],
    open: coverOpener,
  }),
  variant({
    id: 'no-site-nearby',
    step: 3,
    name: 'Nearby Work',
    about: 'Points at a site built for a business like theirs.',
    segment: 'no-site',
    needs: [],
    open: nearbyOpener,
  }),
  variant({
    id: 'no-site-last',
    step: 4,
    name: 'Last Note',
    about: 'A short last note, with a one-word way to say later.',
    segment: 'no-site',
    needs: [],
    open: lastOpener,
  }),
  ...MEASURED.flatMap(segment =>
    READINGS.map(({ suffix, step, name, about, needs, open, when, condition }) =>
      variant({
        id: `${segment}-${suffix}`,
        name,
        about,
        segment,
        step,
        needs,
        open,
        when,
        condition,
      })
    )
  ),
])

/**
 * The id a segment's holdout is recorded under, and the test for one.
 *
 * A holdout is written on the prospect the way a variant is, so it needs an
 * id, and the id says which segment the business was held out of. The suffix
 * is what the queue and the results know one by.
 */
export const holdoutId = segment => `${segment}-holdout`
export const isHoldoutId = id => typeof id === 'string' && id.endsWith('-holdout')

/**
 * One holdout per segment that sends, weighing nothing until the console says
 * otherwise.
 *
 * A business drawn into the holdout is given no message and sent nothing, and
 * is recorded as held so the queue leaves it alone from then on. That is the
 * floor: a slice of each segment that heard nothing, against which what the
 * letters did can one day be read. The share is the holdout's weight against
 * the live weights beside it, so a holdout of 1 beside a letter of 1 holds
 * out half of what is new. Nothing is held out of a segment with nothing live
 * to send, since there is nothing to measure against there.
 */
export const HOLDOUTS = Object.freeze(
  [...new Set(VARIANTS.map(entry => entry.segment))].map(segment =>
    Object.freeze({
      id: holdoutId(segment),
      name: 'Holdout',
      about: 'Given no letter at all, as the group the letters are measured against.',
      segment,
      step: 1,
      status: 'live',
      weight: 0,
      needs: Object.freeze([]),
      when: null,
      condition: null,
      open: null,
      holdout: true,
    })
  )
)

/**
 * Whether a letter is written for a business: the row reads as the letter's
 * segment, carries every column the letter needs, and passes the letter's own
 * test where it has one.
 *
 * This is the whole of the gate, read here by the picker and by the console's
 * preview, so what the preview renders against is a business the sender would
 * actually give the letter to.
 *
 * @param {object} variant A registry entry.
 * @param {object} prospect A candidate row, as lib/outreach/queue.js reads one.
 */
export function fits(variant, prospect) {
  const row = prospect ?? {}
  return (
    variant.segment === segmentOf(row) &&
    variant.needs.every(column => row[column] !== null && row[column] !== undefined) &&
    (typeof variant.when !== 'function' || Boolean(variant.when(row)))
  )
}

/**
 * The variant one prospect is given, the holdout it is drawn into, or null
 * where none fits.
 *
 * A prospect that already holds one keeps it, whatever has happened since: a
 * business that re-qualifies under a second segment, or whose variant has been
 * paused, is still the business the first message was written to, and a
 * follow-up under another id would read as a different company writing. An id
 * the registry no longer knows fits nothing, which leaves the prospect where
 * it stands rather than rolling it a second time.
 *
 * Otherwise the eligible variants are the live ones written for the prospect,
 * carrying a weight, and the roll picks among them in proportion to their
 * weights. The segment's holdout, where it weighs anything, takes the last
 * slice of the draw, so a roll of nought lands on the first variant whatever
 * is held out and the share held out is its weight against the whole. A roll
 * outside [0, 1) is held to it, so a bad draw still lands on a slice rather
 * than past the end of the list.
 *
 * A later step is drawn the same way among the letters registered for it,
 * with no holdout in the draw and no memory of an earlier pick: the business
 * keeps its first letter, and each follow-up is chosen fresh by the shares
 * set for that step.
 *
 * @param {object} prospect A candidate row, as lib/outreach/queue.js reads one.
 * @param {ReadonlyArray<object>} [variants] The registry, with whatever the
 *   console has set laid over it. The code's own defaults otherwise.
 * @param {number} [roll] A number in [0, 1), drawn by the caller.
 * @param {ReadonlyArray<object>} [holdouts] The holdouts, laid over the same way.
 * @param {number} [step] Which letter of the chain is being chosen. The first
 *   unless the caller says otherwise.
 * @returns {object|null} The variant or the holdout, or null where nothing fits.
 */
export function pickVariant(
  prospect,
  variants = VARIANTS,
  roll = 0,
  holdouts = HOLDOUTS,
  step = 1
) {
  const row = prospect ?? {}
  if (step === 1 && row.variant_id) {
    return (
      variants.find(entry => entry.id === row.variant_id) ??
      holdouts.find(entry => entry.id === row.variant_id) ??
      null
    )
  }

  const segment = segmentOf(row)
  const eligible = variants.filter(
    entry =>
      stepOf(entry) === step && entry.status === 'live' && entry.weight > 0 && fits(entry, row)
  )
  if (!eligible.length) return null

  const holding =
    step === 1
      ? holdouts.find(
          entry => entry.segment === segment && entry.status === 'live' && entry.weight > 0
        )
      : null
  const slices = holding ? [...eligible, holding] : eligible
  const total = slices.reduce((sum, entry) => sum + entry.weight, 0)
  const drawn = Number.isFinite(roll) ? Math.min(Math.max(roll, 0), 1) : 0
  const point = drawn * total
  let passed = 0
  for (const entry of slices) {
    passed += entry.weight
    if (point < passed) return entry
  }
  return slices[slices.length - 1]
}

/**
 * Whether any letter, live or not, is registered for a segment at a step. A
 * step nothing is written for is where a business's chain ends; a step whose
 * letters are all paused is one that waits.
 */
export function stepRegistered(variants, segment, step) {
  return variants.some(entry => entry.segment === segment && stepOf(entry) === step)
}

/** The most a variant may weigh, which is plenty for a ratio between a few of them. */
export const WEIGHT_MAX = 100

/**
 * The share of a segment's new businesses one entry takes, as a percentage,
 * or null where it takes none.
 *
 * The share is the entry's weight against every live weight in its segment
 * at its step, the holdout's among them at the first. It is null for an entry
 * that is paused or weighs nothing, and for a holdout with no letter live
 * beside it, since a floor with nothing standing on it holds nothing. A
 * letter with a condition takes this share of the businesses its condition
 * admits, so the figure is the share of the draw rather than of the segment.
 *
 * @param {ReadonlyArray<object>} entries The variants and the holdouts
 *   together, as the console reads them.
 * @param {string} id The entry asked about.
 */
export function shareOf(entries, id) {
  const target = entries.find(entry => entry.id === id)
  if (!target || target.status !== 'live' || !(target.weight > 0)) return null
  const live = entries.filter(
    entry =>
      entry.segment === target.segment &&
      stepOf(entry) === stepOf(target) &&
      entry.status === 'live' &&
      entry.weight > 0
  )
  if (!live.some(entry => !entry.holdout)) return null
  const total = live.reduce((sum, entry) => sum + entry.weight, 0)
  return (target.weight / total) * 100
}

/**
 * The registry with what the console has set laid over it.
 *
 * A stored row names a variant by id and carries the status and the weight it
 * has been set to. Only a known id is read, since a row for a variant that has
 * since been retired is a fact about its history rather than an instruction,
 * and only a value the registry would accept is taken, so a row written by
 * hand with a weight the sender cannot use leaves the code's own default
 * standing rather than emptying a segment.
 *
 * @param {ReadonlyArray<object>} [variants] The registry.
 * @param {Array<{id: string, status?: string, weight?: number}>} [rows] What
 *   is stored, as `outreach_variants` holds it.
 * @returns {ReadonlyArray<object>} A new frozen list in the registry's order.
 */
export function withSettings(variants = VARIANTS, rows = []) {
  const stored = new Map((rows ?? []).filter(row => row?.id).map(row => [row.id, row]))
  return Object.freeze(
    variants.map(entry => {
      const row = stored.get(entry.id)
      if (!row) return entry
      const status = VARIANT_STATUSES.includes(row.status) ? row.status : entry.status
      const weight =
        Number.isInteger(row.weight) && row.weight >= 0 && row.weight <= WEIGHT_MAX
          ? row.weight
          : entry.weight
      return Object.freeze({ ...entry, status, weight })
    })
  )
}

/**
 * Whether a change would leave a segment with nothing live to send.
 *
 * A segment whose every first letter is paused is a queue that quietly
 * empties: the businesses in it are skipped run after run and nothing says
 * why. So the last first letter a segment can still send under cannot be
 * paused and cannot be weighted to nothing, and the console is refused rather
 * than the queue going silent. A segment with nothing live already is left to
 * be changed freely, since no change to it can take away what it does not
 * have. A holdout sends nothing and so never counts as keeping a segment
 * alive, whichever list it arrives in. A later step may be emptied: a chain
 * that waits at a step is a decision, not a silent queue.
 *
 * @param {ReadonlyArray<object>} variants The registry as it stands.
 * @param {string} id The variant being changed.
 * @param {{status?: string, weight?: number}} change What it is being changed to.
 * @returns {boolean} True when the change would empty the segment.
 */
export function wouldEmptySegment(variants, id, change) {
  const target = variants.find(entry => entry.id === id)
  if (!target || stepOf(target) !== 1) return false
  const sends = entry =>
    !entry.holdout &&
    entry.segment === target.segment &&
    stepOf(entry) === 1 &&
    entry.status === 'live' &&
    entry.weight > 0
  if (!variants.some(sends)) return false
  const after = variants.map(entry => (entry.id === id ? { ...entry, ...change } : entry))
  return !after.some(sends)
}

/** The variant an id names, or null where nothing does. */
export function variantById(id) {
  return VARIANTS.find(entry => entry.id === id) ?? null
}
