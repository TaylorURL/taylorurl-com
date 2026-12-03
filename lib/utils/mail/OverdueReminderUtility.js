// Plain HTML with no studio frame on purpose: a letter about money should read as
// a person writing. Pure: the caller passes the moment, so a check can fix the day.

import { BIO_NAME, BIO_PHONE } from './BioUtility.js'
import { escapeHtml } from './EscapeUtility.js'
import { owedSince } from '../billing/OverdueUtility.js'
import { formatInstant } from '../time/ZoneUtility.js'

export const REMINDER_FROM = `${BIO_NAME} <trenton@taylorurl.com>`
export const REMINDER_REPLY_TO = 'trenton@taylorurl.com'

const DOLLARS = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

function money(cents) {
  return DOLLARS.format(cents / 100)
}

function owedDay(invoice) {
  const owed = owedSince(invoice)
  return owed ? formatInstant(owed * 1000, { month: 'long', day: 'numeric' }) : 'recently'
}

function owing(invoice) {
  return invoice.amount_remaining ?? invoice.amount_due ?? 0
}

/**
 * The letter's greeting. Uses the contact name if set, else a two-word personal
 * name; a business name gets "Hello," rather than "Hi Speedway,".
 * @param {object} customer A Stripe customer.
 * @returns {string}
 */
export function greetingFor(customer) {
  const named = customer?.metadata?.contact_name || customer?.name || ''
  const words = String(named).trim().split(/\s+/).filter(Boolean)
  const person = customer?.metadata?.contact_name
    ? words.length >= 1
    : words.length === 2 && words.every(word => /^[A-Za-z][A-Za-z'-]*$/.test(word))
  return person ? `Hi ${words[0]},` : 'Hello,'
}

function joined(names) {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

// A card-charged invoice is open because the card failed, so it says that instead of a due date.
function invoiceSentence(invoice) {
  const amount = money(owing(invoice))
  if (invoice.collection_method === 'charge_automatically') {
    return `I haven't received the ${amount} for invoice ${invoice.number} from ${owedDay(invoice)}, because the card on file didn't go through.`
  }
  return `I haven't received the ${amount} for invoice ${invoice.number}, which was due ${owedDay(invoice)}.`
}

/**
 * @param {{customer: object, invoices: object[], sites: string[]}} reminder
 *   The client, the invoices they owe past the week, and the sites offline over them.
 * @returns {{subject: string, text: string, html: string}}
 */
export function overdueReminder({ customer, invoices, sites = [] }) {
  const several = invoices.length > 1
  const subject = several
    ? `${invoices.length} invoices are past due`
    : `Invoice ${invoices[0].number} is past due`

  // Links sit on their own line so a full stop is never read as part of the URL.
  const owed = several
    ? [
        'You can pay each invoice at the link under it:',
        ...invoices.flatMap(invoice => [invoiceSentence(invoice), invoice.hosted_invoice_url]),
      ]
    : [invoiceSentence(invoices[0]), 'You can pay it here:', invoices[0].hosted_invoice_url]

  const paragraphs = [[greetingFor(customer)], owed]
  if (sites.length) {
    const yours =
      sites.length > 1 ? `Your websites, ${joined(sites)}, are` : `Your website, ${sites[0]}, is`
    const back = sites.length > 1 ? 'They come' : 'It comes'
    const paying = several ? 'these invoices' : 'the invoice'
    const through = several ? 'the payments go' : 'the payment goes'
    paragraphs.push([
      `${yours} offline until you pay ${paying}. ${back} back up a few minutes after ${through} through.`,
    ])
  }
  paragraphs.push([
    `If you've already paid or have a question, reply to this email or call me at ${BIO_PHONE}.`,
  ])
  paragraphs.push(['Thanks,', BIO_NAME, 'TaylorURL'])

  const text = paragraphs.map(lines => lines.join('\n')).join('\n\n')

  const line = value =>
    /^https?:\/\//.test(value)
      ? `<a href="${escapeHtml(value)}">${escapeHtml(value)}</a>`
      : escapeHtml(value)
  const html = [
    '<!doctype html><html><head><meta charset="utf-8"></head><body>',
    ...paragraphs.map(lines => `<p>${lines.map(line).join('<br>')}</p>`),
    '</body></html>',
  ].join('')

  return { subject, text, html }
}
