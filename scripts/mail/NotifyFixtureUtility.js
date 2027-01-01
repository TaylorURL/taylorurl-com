// Shared helpers for the notify checks: a fake response that lowercases header names, quiet logs
// during a call, and the seed data both database stand-ins must agree on.
import { createHash } from 'node:crypto'
import { quietly } from '../harness/CheckRunnerService.js'

/** One notification, as a project posts it. */
export const SETUP = {
  subject: 'A+ short setup on US30',
  severity: 'urgent',
  lines: [
    ['Instrument', 'US30'],
    ['Side', 'SELL'],
  ],
  body: 'Bearish order block swept the high and closed back inside.',
  link: { url: 'https://www.example.com/app/signals' },
  idempotency_key: 'signal:9f3c1d20-4a77-4a1e-9a8e-6d2b0c5f1e33',
}

/** A project's secret as the table holds it. */
export const digestOf = value => createHash('sha256').update(value).digest('hex')

/** How a value compares in a column that does not care about case. */
export const sameIgnoringCase = (held, value) =>
  typeof held === 'string' && typeof value === 'string'
    ? held.toLowerCase() === value.toLowerCase()
    : held === value

/** The status, body and headers `handler` answered `request` with. */
export async function answerTo(handler, request) {
  const answer = { status: 0, body: null, headers: {} }
  const response = {
    setHeader(name, value) {
      answer.headers[String(name).toLowerCase()] = value
    },
    status(code) {
      answer.status = code
      return response
    },
    json(payload) {
      answer.body = payload
      return response
    },
  }
  await quietly(() => handler(request, response))
  return answer
}
