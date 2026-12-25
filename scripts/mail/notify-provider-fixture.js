// The mail provider the notify checks send through: it keeps every message handed to it, and refuses
// them all when told to.

/** The messages handed over since the last `forget`, in order. */
export let handed = []

let refusing = false

/** Drops the messages kept so far. */
export function forget() {
  handed = []
}

/** Whether the provider refuses every message from now on. */
export function refuseSends(on) {
  refusing = on
}

/** Puts the provider in place of the network, for the rest of the run. */
export function answerSends() {
  globalThis.fetch = async (url, options) => {
    handed.push({ url, body: JSON.parse(options.body), headers: options.headers })
    if (refusing) return { ok: false, status: 422, text: async () => 'the provider refused' }
    return {
      ok: true,
      status: 200,
      text: async () => '',
      json: async () => ({ id: `provider-${handed.length}` }),
    }
  }
}
