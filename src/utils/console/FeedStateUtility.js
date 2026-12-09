// A feed's payload is filed under the query that produced it and reads as null for any other
// query, so a section never draws the last question's figures while the new read loads.

export const NOTHING_HELD = { key: null, value: null }

/**
 * @param {{key: string|null, value: unknown}} held - what came back, and for what
 * @param {string} key - the query being asked now
 * @returns {unknown} the value, or null if it belongs to a different query (the feed then shows loading)
 */
export function answerFor(held, key) {
  return held.key === key ? held.value : null
}
