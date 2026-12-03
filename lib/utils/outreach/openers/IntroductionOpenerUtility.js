/**
 * The cold first letter for a business that gets no draft site. It carries no phone
 * number: the first letter to a stranger offers only the reply button.
 */

import { BIO_NAME } from '../../mail/BioUtility.js'
import { plainLetter } from './PlainLetterUtility.js'
import { pick, plainName, reviewsLine, siteFinding } from './ResearchOpenerUtility.js'

/**
 * The subject is only who is writing; topic subjects opened under 30 per cent.
 * The studio half must match `from_name` in `outreach_settings`, a database row.
 */
const SUBJECT = `${BIO_NAME}, TaylorURL`

export function introductionOpener(prospect, where) {
  const name = plainName(prospect.name)
  const seed = prospect.name
  const praise = reviewsLine(prospect)
  const finding = siteFinding(prospect)
  const town = prospect.town
  const found = pick(seed, [
    town
      ? `I came across ${name} this week while looking at businesses around ${town}.`
      : `I came across ${name} this week.`,
    `I was looking at ${name} online the other day.`,
    town
      ? `Ran into ${name} while I was looking around ${town} online.`
      : `Ran into ${name} online this week.`,
  ])
  const who = pick(seed, [
    `I'm Trenton, I build websites for local businesses ${where}.`,
    `I'm Trenton. I do websites for small businesses ${where}.`,
  ])
  const ask = pick(seed, [
    `Would you be up for a quick call sometime this week? 15 minutes, tops.`,
    `Any interest in a quick 15-minute call to go over what I'd change?`,
    `Worth a quick call? Just reply with a day that works.`,
  ])
  return plainLetter(SUBJECT, [[found, praise].filter(Boolean).join(' '), finding, `${who} ${ask}`])
}
