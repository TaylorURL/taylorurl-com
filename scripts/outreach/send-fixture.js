// The fake clock, mail login, mail server and address check the send checks use. It is set up on
// load, before any check loads the route, so no case can reach a real network.
import nodemailer from 'nodemailer'
import { checkAddress } from '../../lib/utils/outreach/prospects/AddressUtility.js'

process.env.OUTREACH_SMTP_USER = 'studio@example.com'
process.env.OUTREACH_SMTP_PASSWORD = 'not-a-password'
process.env.OUTREACH_SEND_ARMED = 'true'

/** The instant every send case is run at, and the one the address is settled at. */
export const AFTERNOON = new Date('2026-08-28T18:00:00.000Z').getTime()

/** Settles the address check for `email` at `AFTERNOON`, as a domain with a mail server. */
export const settleAddress = email =>
  checkAddress(null, email, {
    now: AFTERNOON,
    resolveMx: async () => [{ exchange: 'mx.example.com', priority: 10 }],
  })

/** Runs `run` with the clock held at `AFTERNOON`. */
export async function atMidAfternoon(run) {
  const Real = Date
  class Frozen extends Real {
    constructor(...args) {
      return args.length ? new Real(...args) : new Real(AFTERNOON)
    }
    static now() {
      return AFTERNOON
    }
  }
  globalThis.Date = Frozen
  try {
    return await run()
  } finally {
    globalThis.Date = Real
  }
}

/** Every message the transport was handed, and a way to empty the list between cases. */
export const TRANSPORT = (() => {
  const sent = []
  nodemailer.createTransport = () => ({
    sendMail: async message => {
      sent.push(message)
      return { messageId: '<delivered-1@example.com>' }
    },
  })
  return { sent, clear: () => sent.splice(0, sent.length) }
})()
