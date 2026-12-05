/**
 * The configuration held across a reload.
 *
 * The configurator asks five questions before it asks for a card, and all five
 * answers live in component state. A reload, a mistaken back gesture, or a tab
 * the phone dropped to reclaim memory took every one of them and put the
 * visitor back on the first question with nothing to show for the five minutes
 * they had spent. The step is the most expensive screen on the site to have to
 * fill in twice.
 *
 * So the picked configuration is written down as it is made and read back on
 * the next mount. Session storage rather than local: the answers belong to the
 * visit that made them, and a browser shared in a shop should not open on
 * somebody else's brief a week later.
 *
 * What is typed into the payment form - an address, the business the card is
 * being used for, the site it replaces - is never written here. It is personal
 * data that the visitor has not chosen to leave anywhere, and it is a screen
 * they are already standing on rather than four screens behind them.
 */

/** Where the held configuration lives. */
const KEY = 'tu_start'

/** The browser's own store, where there is one. */
function store() {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    // A browser set to block site data throws on the accessor itself rather
    // than answering empty, so reaching it is what has to be guarded.
    return null
  }
}

const strings = value =>
  Array.isArray(value) ? value.filter(item => typeof item === 'string') : []

const text = value => (typeof value === 'string' ? value : null)

/**
 * The configuration a visit left behind, or null where there is none.
 *
 * Every field is read back through its own shape rather than trusted, because
 * what comes out of the store is whatever version of this page last wrote it.
 * A half-understood entry restores as nothing, which costs the visitor the
 * answers they would have lost anyway.
 */
export function recalledStart() {
  const held = store()
  if (!held) return null

  try {
    const raw = JSON.parse(held.getItem(KEY) || 'null')
    if (!raw || typeof raw !== 'object') return null

    const look = raw.look && typeof raw.look === 'object' ? raw.look : {}

    return {
      tradeId: text(raw.tradeId),
      designs: strings(raw.designs),
      chosenTools: strings(raw.chosenTools),
      provider: text(raw.provider),
      look: {
        feels: strings(look.feels),
        brand: text(look.brand),
        photos: text(look.photos),
        voice: text(look.voice),
        notes: typeof look.notes === 'string' ? look.notes : '',
      },
      step: Number.isInteger(raw.step) && raw.step >= 0 ? raw.step : 0,
    }
  } catch {
    // A refused read and a half-written entry come to the same thing: the
    // configurator opens on its first question, which is where it opens for
    // somebody arriving for the first time.
    return null
  }
}

/** Records the configuration as it stands. */
export function rememberStart(configuration) {
  const held = store()
  if (!held) return

  try {
    held.setItem(KEY, JSON.stringify(configuration))
  } catch {
    // A full or refused store costs the restore and nothing else.
  }
}
