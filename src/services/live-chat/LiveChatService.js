// The thread id sits in sessionStorage: it lasts across pages and ends when the
// tab closes, so nothing stays behind on a shared computer.

import { faultFromResponse } from '../../utils/errors/FaultUtility.js'

const ENDPOINT = '/api/live-chat'
const THREAD_KEY = 'taylorurl_live_thread'

/** Storage that answers even where the browser refuses it. */
function held(read) {
  if (typeof window === 'undefined') return null
  try {
    return read(window.sessionStorage)
  } catch {
    // Private windows throw on access; chat still works, each turn starts a new thread.
    return null
  }
}

export const threadHeld = () => held(store => store.getItem(THREAD_KEY))

const holdThread = id => held(store => store.setItem(THREAD_KEY, id))

export const dropThread = () => held(store => store.removeItem(THREAD_KEY))

let toldOnce = false

/**
 * Logs once per page that no chat widget was drawn: an `{"up": false}` probe is a clean 200 that
 * no monitor catches. The error reporter keeps it out of the visitor's console.
 * @param {string} why - What the door answered, in the report's own words.
 */
function tellUsTheAssistantIsGone(why) {
  if (toldOnce || typeof window === 'undefined') return
  toldOnce = true
  console.error(`Live chat: no assistant, so no widget was drawn. ${why}`)
}

// Gaps between retries. The home-hosted assistant drops off for minutes at a time, and the first
// gap outlasts the endpoint's 10 s cache of a no.
export const ASK_GAPS_MS = [12000, 30000, 60000]

const cancelled = () => Object.assign(new Error('The probe was cancelled.'), { name: 'AbortError' })

/** Waits `ms`, or rejects with an AbortError when the signal aborts. */
function rest(ms, signal) {
  return new Promise((settle, drop) => {
    if (signal?.aborted) {
      drop(cancelled())
      return
    }
    const stop = () => {
      clearTimeout(timer)
      drop(cancelled())
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop)
      settle()
    }, ms)
    signal?.addEventListener('abort', stop, { once: true })
  })
}

/**
 * One probe. `why` is the report text, or null when there is nothing worth
 * reporting (a branch build with no assistant, or the browser is offline).
 *
 * @returns {Promise<{ up: boolean, why: string|null }>}
 */
async function askOnce(signal) {
  try {
    const response = await fetch(ENDPOINT, { method: 'GET', signal })
    if (!response.ok) return { up: false, why: `The door answered HTTP ${response.status}.` }
    const payload = await response.json()
    if (payload.up === true) return { up: true, why: null }
    // Only branch builds answer `wired: false`; nothing broke, so nothing is reported.
    if (payload.wired === false) return { up: false, why: null }
    return { up: false, why: 'The door answered that there is nothing behind it.' }
  } catch (cause) {
    // The visitor left the page; that is not an outage.
    if (cause.name === 'AbortError') throw cause
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { up: false, why: null }
    }
    return { up: false, why: 'The door could not be reached.' }
  }
}

// The endpoint holds a no for 10 s, so an answer this young is as good as a new one.
const ANSWER_LASTS_MS = 10000
let answered = null

/** One ask for a page that shows the state itself. The chat, mounting just after it, takes the same answer. */
export function assistantUpNow() {
  answered = { at: Date.now(), answer: askOnce() }
  return answered.answer.then(answer => answer.up)
}

function takeAnswer() {
  const held = answered
  answered = null
  return held && Date.now() - held.at < ANSWER_LASTS_MS ? held.answer : null
}

/**
 * Whether the assistant would answer a turn now. Anything but a plain yes is a
 * no. Retries on ASK_GAPS_MS until the first yes; only a no on every ask is reported.
 *
 * @param {{ signal?: AbortSignal, gapsMs?: number[] }} [options]
 * @returns {Promise<boolean>}
 */
export async function assistantUp({ signal, gapsMs = ASK_GAPS_MS } = {}) {
  let last = { up: false, why: null }

  for (let asked = 0; asked <= gapsMs.length; asked += 1) {
    if (asked > 0) await rest(gapsMs[asked - 1], signal)
    last = await ((asked === 0 && takeAnswer()) || askOnce(signal))
    if (signal?.aborted) throw cancelled()
    if (last.up) return true
  }

  if (last.why) tellUsTheAssistantIsGone(last.why)
  return false
}

/**
 * Sends one turn. A refusal is thrown as a readable sentence, since the widget
 * shows it next to the assistant's own replies.
 *
 * @param {{ message: string, path?: string, signal?: AbortSignal }} turn
 * @returns {Promise<{ reply: string, session: string|null, offline: boolean }>}
 */
export async function sendTurn({ message, path, signal }) {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, session: threadHeld(), path }),
    signal,
  })

  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(
      faultFromResponse(response, payload, 'The assistant did not answer. Try again in a moment.')
    )
  }

  if (payload.session) holdThread(payload.session)

  return {
    reply: payload.reply,
    session: payload.session || null,
    offline: Boolean(payload.offline),
  }
}
