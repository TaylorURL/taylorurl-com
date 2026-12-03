// The fetch a check uses instead of the network. It throws when called, so a path the check forgot
// to stub fails right there instead of making a real request.

/** A fetch that refuses every request it is handed. */
export const OFFLINE = () => {
  throw new Error('a check reached the network')
}
