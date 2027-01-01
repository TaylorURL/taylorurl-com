// Checks the client notifications endpoint: no sending as another project, no double sends, no
// false success, and only `urgent` rings a phone. Run: npm run check:notify
import { INBOX, notice, sendNotice } from '../NoticeService.js'
import { confirmationBodies } from '../../../utils/mail/MailMessageUtility.js'
import { htmlBody } from '../../../../api/contact.js'
import { renderIssueEmail } from '../../../utils/mail/EmailTemplateUtility.js'
import {
  CAPS,
  SEVERITIES,
  brandOf,
  clientNotice,
  envelopeFor,
  floorsReached,
  readNotification,
} from '../NotifyService.js'
import { expect as check, finish } from '../../../../scripts/harness/CheckRunnerService.js'
import {
  DESK,
  DESK_SECRET,
  freshState,
  stubDb,
} from '../../../../scripts/mail/NotifyDBFixtureUtility.js'
import { SETUP, answerTo } from '../../../../scripts/mail/NotifyFixtureUtility.js'
import { forget, handed } from '../../../../scripts/mail/NotifyProviderFixtureUtility.js'

// Set before the endpoint is imported, because a module reads its environment once. Neither key opens anything.
process.env.RESEND_API_KEY = 'resend-key-for-the-cases'
const CRON_SECRET = 'a-cron-secret-for-the-cases'
process.env.CRON_SECRET = CRON_SECRET

const { resolve } = await import('../../../../api/notify.js')
const notifyHandler = (await import('../../../../api/notify.js')).default

/** The studio masthead, byte for byte. Every studio sender must still draw exactly this. */
const STUDIO_MASTHEAD = `<tr><td bgcolor="#1f1e1d" style="padding:26px 40px;background-color:#1f1e1d;">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;">
      <tr>
        <td align="left" valign="middle" style="line-height:0;font-size:0;"><img src="https://www.taylorurl.com/images/email/wordmark-on-dark.png" alt="TaylorURL" width="120" height="36" style="display:block;width:120px;height:36px;border:0;outline:none;text-decoration:none;" /></td>
        <td align="right" valign="middle"><div style="font-family:'Geist Mono', Consolas, 'Courier New', Courier, monospace;font-size:10px;letter-spacing:0.16em;text-transform:uppercase;line-height:1.7;color:#b0aea5;">TaylorURL LLC</div><div style="font-family:'Geist Mono', Consolas, 'Courier New', Courier, monospace;font-size:10px;letter-spacing:0.16em;text-transform:uppercase;line-height:1.7;color:#b0aea5;">Baytown, TX</div><div style="font-family:'Geist Mono', Consolas, 'Courier New', Courier, monospace;font-size:10px;letter-spacing:0.16em;text-transform:uppercase;line-height:1.7;color:#b0aea5;">(936) 391-1956</div></td>
      </tr>
    </table>
  </td></tr>`

const STUDIO_NOTICE = notice({
  label: 'Speed Check',
  subject: 'A subject',
  rows: [
    ['One', '1'],
    ['Two', '2'],
  ],
  body: 'Carried words.',
  replyTo: 'someone@example.com',
})

const SENDERS = {
  'the studio notice': STUDIO_NOTICE.html,
  'the signup confirmation': confirmationBodies(
    'https://www.taylorurl.com/confirm?t=1',
    'https://www.taylorurl.com/unsubscribe?t=1'
  ).html,
  'the enquiry notice': htmlBody({
    name: 'Sam',
    email: 'sam@example.com',
    company: 'Ace',
    projectType: 'site',
    contactMethod: 'either',
    phone: '',
    message: 'Hello there',
    form: 'contact',
    path: '/',
    campaign: null,
    referrer: '',
  }),
  'a newsletter issue': renderIssueEmail({
    issue: {
      id: 'issue',
      slug: 'first-light',
      title: 'First light',
      preheader: 'What went out',
      body: [{ type: 'paragraph', text: 'A line of copy.' }],
    },
    subscriber: {
      id: 'sub',
      email: 'reader@example.com',
      unsub_token: '11111111-2222-4333-8444-555555555555',
    },
    unsubscribeEndpoint: 'https://www.taylorurl.com/unsubscribe',
    siteUrl: 'https://www.taylorurl.com',
  }).html,
}

for (const [named, html] of Object.entries(SENDERS)) {
  check(html.includes(STUDIO_MASTHEAD), `${named} no longer draws the studio masthead unchanged`)
}

// A brand colour leaking into the default would repaint all four studio senders.
check(STUDIO_NOTICE.html.includes('#1a4ed8'), 'a studio notice lost its own accent')

{
  const db = stubDb(freshState())

  const own = await resolve(db, `Bearer ${DESK_SECRET}`, 'desk')
  check(own.project && own.project.slug === 'desk', 'a project could not send as itself')

  const other = await resolve(db, `Bearer ${DESK_SECRET}`, 'shop')
  check(other.status === 401, "a project's secret was allowed to name another project")

  const unknown = await resolve(db, 'Bearer nothing-like-a-secret', 'desk')
  check(unknown.status === 401, 'an unrecognised secret was not refused')

  const unnamed = await resolve(db, `Bearer ${DESK_SECRET}`, '')
  check(unnamed.status === 401, 'a call naming no project was allowed')

  const empty = await resolve(db, 'Bearer ', 'desk')
  check(empty.status === 401, 'a bearer with no token was allowed')

  const said = new Set([other.error, unknown.error, unnamed.error, empty.error])
  check(said.size === 1, 'the refusals are worded differently and say which projects exist')

  // Only the studio's scheduler may post without the project's secret; the header picks the project.
  const scheduled = await resolve(db, `Bearer ${CRON_SECRET}`, 'shop')
  check(
    scheduled.project && scheduled.project.slug === 'shop',
    'the studio could not post for a project'
  )
}

const posted = body => readNotification(body, DESK)

check(posted({ subject: '', body: 'x' }).error, 'a notification with no subject was accepted')
check(
  posted({ subject: 'A setup' }).error,
  'a notification with neither lines nor body was accepted'
)
check(
  posted({ subject: 'A setup', body: 'x', severity: 'loud' }).error,
  'an unknown severity was accepted'
)
check(
  posted({ subject: 'A setup', body: 'x', link: { url: 'http://www.example.com' } }).error,
  'a link that is not https was accepted'
)
check(
  posted({ subject: 'A setup', body: 'x', link: { url: 'javascript:alert(1)' } }).error,
  'a javascript link was accepted'
)
check(
  posted({ subject: 'A setup', body: 'x', idempotency_key: 'not a key' }).error,
  'a malformed idempotency key was accepted'
)
check(
  posted({ subject: 'A setup', body: 'x' }).notification,
  'an ordinary notification was refused'
)
check(
  posted({ subject: 'A setup', lines: [['Side', 'SELL']] }).notification,
  'a notification carrying lines alone was refused'
)

{
  const read = posted({
    subject: `  A${' '.repeat(4)}setup\non US30  `,
    severity: 'urgent',
    lines: [
      ['Side', 'SELL'],
      ['bad'],
      [1, 2],
      ...Array.from({ length: 30 }, (_, at) => [`L${at}`, `V${at}`]),
    ],
    body: 'x'.repeat(9000),
    link: { url: 'https://www.example.com/app/signals' },
    unknown_field: 'ignored',
  }).notification

  check(read.subject === 'A setup on US30', 'the subject was not single-lined and collapsed')
  check(read.lines.length === CAPS.lines, 'the line cap did not hold')
  check(read.lines[0][0] === 'Side', 'a malformed pair took a good one with it')
  check(read.body.length === CAPS.body, 'the body cap did not hold')
  check(
    read.link.label === 'Open The Desk',
    "the link did not fall back to the project's own label"
  )
  check(/^[A-Za-z0-9:_.-]+$/.test(read.key), 'a caller naming no key was not given one')
}
check(SEVERITIES.join(',') === 'info,warning,urgent', 'the published severity ladder changed')
check(CAPS.request === 16 * 1024, 'the published request ceiling changed')
check(CAPS.subject === 140 && CAPS.body === 4000, 'the published field caps changed')

check(
  floorsReached('urgent').includes('info'),
  'an urgent notification did not reach a seat taking everything'
)
check(
  !floorsReached('info').includes('urgent'),
  'a quiet notification woke a seat that asked for urgent alone'
)
check(floorsReached('warning').includes('warning'), 'a notification did not reach its own floor')
check(
  !SEVERITIES.some(severity => floorsReached(severity).includes('nonsense')),
  'a floor nobody recognises was mailed anyway'
)
check(floorsReached('warning').join(',') === 'info,warning', 'the floors an alert reaches changed')

// Awaited in place: every case shares one stand-in provider, so two running at once would mix messages.
await import('./NotifyService.Delivery.test.js')

{
  const message = clientNotice(DESK, posted(SETUP).notification)
  const drawn = message.html

  check(!drawn.includes('wordmark-on-dark'), "a client message drew the studio's wordmark")
  check(!drawn.includes('#1a4ed8'), "a client message drew the studio's accent")
  check(!drawn.includes('TaylorURL LLC'), "a client message carried the studio's annotation")
  check(!drawn.includes('trenton-taylor-email'), 'a client message carried the bio portrait')
  check(!drawn.includes('(936) 391-1956'), "a client message carried the studio's phone number")
  check(!drawn.includes('I was a district manager'), 'a client message carried the bio')
  check(!drawn.includes(STUDIO_MASTHEAD), 'a client message opened on the studio masthead')

  check(drawn.includes('#4b45d4'), "a client message did not draw the project's own accent")
  check(drawn.includes('Example Desk'), 'a client message did not name the project')
  check(
    drawn.includes('/site-icons/example.com.png'),
    "a client message did not draw the project's own mark"
  )
  check(
    drawn.includes('Example Desk · example.com'),
    'a client message did not sign off as the project'
  )
  check(drawn.includes('Open The Desk'), 'a client message drew no way to the thing it is about')
  check(
    message.text.includes('https://www.example.com/app/signals'),
    'the plain half carried no address'
  )
  check(message.replyTo === 'trenton@taylorurl.com', 'a reply to a client message reaches nobody')

  // The mark is a badge, so the name must also be text, which is all a reader blocking images sees.
  const brand = brandOf(DESK)
  check(brand.wordmark === false, "a client's badge was treated as a wordmark")
  check(brand.ground === 'light', 'a pale mark was drawn on the black slab')
  check(brand.annotation.join() === 'example.com', "the masthead did not name the project's domain")
  check(
    brand.markUrl.startsWith('https://') && brand.markUrl.endsWith('/site-icons/example.com.png'),
    'a mark named by path did not become an address a mail client can fetch'
  )

  const envelope = envelopeFor(DESK, 'info')
  check(envelope.urgent === false, 'a notice was marked urgent on the envelope')
  check(
    envelopeFor({ ...DESK, from_name: 'Example Desk, Inc.' }, 'info').from.startsWith('"'),
    'a display name carrying a comma was not quoted and splits the header'
  )
}

async function callHandler(request) {
  return answerTo(notifyHandler, { headers: {}, ...request })
}

{
  const wrongMethod = await callHandler({ method: 'DELETE' })
  check(wrongMethod.status === 405, 'a method the endpoint does not take was not refused')
  check(wrongMethod.headers.allow === 'GET, POST', 'a 405 did not name the methods it takes')
  check(
    wrongMethod.headers['cache-control'] === 'private, no-store',
    'a refusal was left cacheable'
  )

  const tooLarge = await callHandler({
    method: 'POST',
    headers: { 'content-length': String(CAPS.request + 1) },
  })
  check(tooLarge.status === 413, 'a body past the ceiling was not refused')

  // No keys are set, so reaching "not configured" proves the size and bearer checks run before the database.
  const bare = await callHandler({ method: 'POST', headers: {} })
  check(bare.status === 401, 'a call carrying no credential reached the database')

  const unconfigured = await callHandler({
    method: 'POST',
    headers: { authorization: `Bearer ${DESK_SECRET}`, 'x-notify-project': 'desk' },
  })
  check(unconfigured.status === 503, 'a deployment holding no database keys did not say so')
  check(
    unconfigured.headers['cache-control'] === 'private, no-store',
    'an answer was left cacheable'
  )
}

{
  forget()
  await sendNotice(STUDIO_NOTICE, 'resend-key-for-the-cases')
  const said = handed[0].body
  check(said.from === 'TaylorURL Website <website@taylorurl.com>', 'a studio notice changed sender')
  check(said.to.join() === INBOX, 'a studio notice changed inbox')
  check(said.headers && said.headers.Importance === 'high', 'a studio notice stopped being urgent')
  check(said.reply_to === 'someone@example.com', 'a studio notice lost its reply address')
}

await finish()

console.log(
  'notify: the four senders that speak for the studio draw the same masthead byte for byte, a ' +
    "project's secret cannot name another project and every refusal is worded alike, a posted key " +
    'is claimed before the transport is touched so a retry sends nothing, a run whose sends all ' +
    'failed answers 502 and leaves the claim retakeable, a suppressed or paused or higher-standing ' +
    'seat is reported as nobody reached rather than as a success, only urgent carries the urgent ' +
    "headers, the ceilings hold and say how long for, and a client's message carries none of the " +
    "studio's mark, accent, annotation, number or bio"
)
