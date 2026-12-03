// US commercial email is opt-out, so outreach rows are lawful recipients; an unsubscribe
// or hard bounce removes any row whatever its source.

export const CLIENT = 'client'

export const PROSPECT = 'prospect'

const CLIENT_SOURCES = ['client', 'console']

/**
 * Which side of the list one address is on. A confirmed self-subscriber is a
 * prospect: client copy assumes a live site the studio runs.
 * @param {{source?: string}} row A `subscribers` row, or anything carrying its source.
 * @returns {string} `CLIENT` or `PROSPECT`.
 */
export function audienceOf(row) {
  return CLIENT_SOURCES.includes(row?.source) ? CLIENT : PROSPECT
}
