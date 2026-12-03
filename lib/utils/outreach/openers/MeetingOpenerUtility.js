/**
 * The second letter: proof of work, then an ask for a call or visit, threaded under
 * the introduction. The clients it names must stay on the linked portfolio page.
 */

import { BIO_NAME, BIO_PHONE } from '../../mail/BioUtility.js'
import { bareHost, plainLetter, threaded } from './PlainLetterUtility.js'
import { hasNoSite, phoneSeconds, pick, plainName } from './ResearchOpenerUtility.js'

/** The subject where there is no first letter to thread under, which is the introduction's own. */
const SUBJECT = `${BIO_NAME}, TaylorURL`

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * How long ago the first letter went, in words, read from its real send day
 * since the reader can check it. Says two weeks when there is no day.
 *
 * @param {string|Date|null|undefined} sentAt When the first letter was sent.
 * @param {Date} [at] The moment this one is written for.
 */
export function sinceFirst(sentAt, at = new Date()) {
  const days = sentAt ? (new Date(at).getTime() - new Date(sentAt).getTime()) / DAY_MS : NaN
  if (!Number.isFinite(days) || days < 18) return 'a couple of weeks ago'
  if (days < 25) return 'about three weeks ago'
  if (days < 45) return 'about a month ago'
  return 'a while back'
}

export function meetingOpener(prospect, where, shot, context = {}) {
  const name = plainName(prospect.name)
  const seed = prospect.name
  const seconds = phoneSeconds(prospect)
  const when = sinceFirst(context.prior?.sent_at, context.at)
  const opener = pick(seed, [
    `Wanted to follow up on my email from ${when}.`,
    `Just circling back on my note from ${when}.`,
  ])
  const recap = hasNoSite(prospect)
    ? `Still think a simple site would pay for itself pretty quick for ${name}.`
    : seconds !== null && seconds >= 3
      ? `The load time on ${bareHost(prospect.website) ?? 'your site'} is an easy fix, and it's the kind of thing that quietly costs calls.`
      : `Still think there's an easy win on the website for ${name}.`
  const work = context.site
    ? `Here's some of what I've done around here, Speedway 146 in Baytown is one: ${context.site}`
    : `Speedway 146 in Baytown is one I did recently if you want to see my work.`
  const ask = pick(seed, [
    `I'm local, so I can come by if that's easier. Is there a day this week that works? Or call me at ${context.phone ?? BIO_PHONE}.`,
    `Happy to swing by in person if you'd rather. What day's good for you? My cell is ${context.phone ?? BIO_PHONE}.`,
  ])
  return plainLetter(threaded(context, SUBJECT), [`${opener} ${recap}`, work, ask])
}
