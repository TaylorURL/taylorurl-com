import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Phone } from 'lucide-react'
import { faultMessage } from '@utils/errors/FaultUtility'
import { useSession } from '@hooks/sessions/useSession'
import { useToast } from '@hooks/chrome/useToast'
import { useInboxFeed } from '@hooks/console/useInboxFeed'
import { dayIn, formatInstant } from '@lib/utils/time/ZoneUtility.js'
import { fillTemplate, TEMPLATE_LIMITS, unfilled } from '@lib/utils/leads/TemplateUtility.js'
import { Avatar } from '../../../../components/console/Avatar'
import { Badge } from '../../../../components/console/Badge'
import { ConsoleError } from '../../../../components/console/ConsoleError'
import { PageHead } from '../../../../components/console/PageHead'
import { Panel } from '../../../../components/console/Panel'
import { PickSplit } from '../../../../components/console/PickSplit'
import { SectionNotice } from '../../../../components/console/SectionNotice'
import { SkeletonBar } from '../../../../components/console/SkeletonBar'
import { SkeletonRows } from '../../../../components/console/SkeletonRows'
import { useViewKey } from '../../../../hooks/console/useViewKey'
import {
  handled,
  heardAt,
  standing,
  telHref,
  time,
  who,
  words,
} from '../../../../utils/console/LeadStateUtility'

// Every source the database can hold is listed, spelled as the database spells it, so old rows still get a name.
const DOORS = new Map([
  ['contact', 'Contact form'],
  ['tools', 'Tools enquiry'],
  ['speed-check', 'Speed check'],
  ['ad', 'Paid ad'],
  ['configurator', 'Configurator'],
  ['payment', 'Payment page'],
])

const doorName = source => DOORS.get(source) || source

const VIEWS = [{ key: 'enquiries', label: 'Enquiries' }]

const titled = words => words.replace(/\b[a-z]/g, letter => letter.toUpperCase())

function when(value) {
  return formatInstant(value, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function rowWhen(value) {
  if (!value) return ''
  if (dayIn(new Date(value)) === dayIn())
    return formatInstant(value, { hour: 'numeric', minute: '2-digit' })
  return formatInstant(value, { month: 'short', day: 'numeric' })
}

function replySubject(conversation) {
  const last = [...(conversation || [])].reverse().find(entry => entry.subject)
  if (!last) return ''
  return /^re:/i.test(last.subject) ? last.subject : `Re: ${last.subject}`
}

function siteHref(value) {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`
}

function InboxRow({ lead, open, onOpen }) {
  const state = standing(lead)
  const said = words(lead)
  return (
    <li>
      <button
        type="button"
        aria-current={open ? 'true' : undefined}
        onClick={onOpen}
        className="console-row [--row:50px_minmax(0,1fr)]"
      >
        <Avatar name={who(lead)} />
        <span>
          <span className="flex items-baseline gap-3">
            <b className="flex-1">{who(lead)}</b>
            <small className="flex-shrink-0">{rowWhen(heardAt(lead))}</small>
          </span>
          <small>{said || doorName(lead.source)}</small>
        </span>
        <span className="col-start-2 flex flex-wrap gap-1.5 pb-1">
          <Badge tone={state ? 'plain' : 'warn'}>{state ? titled(state) : 'Waiting'}</Badge>
          {said && <Badge>{doorName(lead.source)}</Badge>}
        </span>
      </button>
    </li>
  )
}

function Message({ entry, lead }) {
  const theirs = entry.from === 'them'
  const door = entry.kind === 'note' ? doorName(lead.source) : null
  return (
    <article className="console-bubble" data-from={theirs ? 'them' : 'us'}>
      <header>
        {theirs ? who(lead) : entry.by || 'TaylorURL'}
        <span>{[door, when(entry.at)].filter(Boolean).join(', ')}</span>
      </header>
      {entry.subject && <p className="text-[15px] opacity-85">{entry.subject}</p>}
      <p className="whitespace-pre-line">{entry.body}</p>
    </article>
  )
}

function ReplyBox({ lead, conversation, templates, sending, onSend }) {
  const [templateId, setTemplateId] = useState('')
  // Null until something is typed or picked, so the subject can follow the conversation as it loads.
  const [subject, setSubject] = useState(null)
  const [body, setBody] = useState('')
  const [fault, setFault] = useState(null)
  const toast = useToast()

  if (!lead.email) {
    return (
      <p className="text-[19px] font-semibold">
        There is no address to write to.{lead.phone && ` Call them on ${lead.phone}.`}
      </p>
    )
  }
  if (lead.unsubscribed_at) {
    return (
      <p className="text-[19px] font-semibold">
        They unsubscribed, so nothing goes to them from here.
      </p>
    )
  }

  const shownSubject = subject ?? replySubject(conversation)
  const standingBlanks = unfilled(`${shownSubject}\n${body}`)
  const ready = shownSubject.trim() && body.trim() && !standingBlanks.length && !sending

  const startFrom = id => {
    setTemplateId(id)
    const saved = templates.find(row => row.id === id)
    if (!saved) return
    setSubject(fillTemplate(saved.subject, lead))
    setBody(fillTemplate(saved.body, lead))
  }

  const submit = async event => {
    event.preventDefault()
    setFault(null)
    const answer = await onSend({ id: lead.id, subject: shownSubject, body, templateId })
    if (!answer.ok) {
      setFault(faultMessage(answer.error, 'That did not go. Try again in a moment.'))
      return
    }
    toast(`Sent to ${lead.email}.`, 'success')
    // Only what was sent is cleared: the fields stay open while a reply is on its way.
    setTemplateId(held => (held === templateId ? '' : held))
    setSubject(held => (held === subject ? null : held))
    setBody(held => (held === body ? '' : held))
  }

  return (
    <form onSubmit={submit} className="grid gap-2.5">
      <div className="mb-1 grid items-center gap-2.5 sm:grid-cols-2">
        <h3 className="min-w-0 truncate text-[21px] font-bold tracking-[-0.02em]">
          Reply to {lead.email}
        </h3>
        {templates.length > 0 && (
          <select
            className="console-select"
            value={templateId}
            onChange={event => startFrom(event.target.value)}
            aria-label="Use a Saved Reply"
          >
            <option value="">Use a Saved Reply</option>
            {templates.map(saved => (
              <option key={saved.id} value={saved.id}>
                {saved.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <input
        type="text"
        required
        maxLength={TEMPLATE_LIMITS.subject}
        value={shownSubject}
        onChange={event => setSubject(event.target.value)}
        placeholder="Subject"
        aria-label="Subject"
        className="console-field"
      />
      <textarea
        required
        rows={6}
        maxLength={TEMPLATE_LIMITS.body}
        value={body}
        onChange={event => setBody(event.target.value)}
        placeholder="Write your reply"
        aria-label="Message"
        className="console-field resize-y"
      />
      {fault && (
        <p className="console-trouble" role="alert">
          {fault}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4 pt-1">
        <button type="submit" disabled={!ready} className="console-button is-large">
          {sending ? 'Sending' : 'Send Reply'}
        </button>
        {standingBlanks.length > 0 && (
          <p className="text-[16px] font-semibold">
            Still blank: {standingBlanks.join(', ')}. Fill each one in before it goes.
          </p>
        )}
      </div>
    </form>
  )
}

function Reading({
  lead,
  conversation,
  conversationError,
  templates,
  saving,
  sending,
  onMark,
  onSend,
  onClose,
}) {
  const state = standing(lead)
  const done = handled(lead)
  const busy = saving === lead.id

  const facts = [lead.business && lead.name, lead.town, lead.email, state && titled(state)].filter(
    Boolean
  )

  return (
    <div className="grid gap-[var(--console-gap)]">
      <Panel busy={!conversation && !conversationError}>
        <header className="console-pick-head">
          <button
            type="button"
            className="console-quiet is-round console-back"
            aria-label="Back to the Inbox"
            onClick={onClose}
          >
            <ArrowLeft className="h-6 w-6" strokeWidth={2.4} aria-hidden="true" />
          </button>
          <div>
            <h2>{who(lead)}</h2>
            <p>{facts.join(', ')}</p>
          </div>
        </header>
        <div className="mb-6 mt-4 flex flex-wrap gap-2">
          {lead.phone && (
            <a className="console-button" href={telHref(lead.phone)}>
              <Phone className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
              {lead.phone}
            </a>
          )}
          <button
            type="button"
            className="console-dark"
            disabled={busy}
            onClick={() => onMark(lead.id, { mark: 'contacted', on: !done })}
          >
            {done ? 'Mark Not Handled' : 'Mark Handled'}
          </button>
          <button
            type="button"
            className="console-quiet"
            disabled={busy}
            onClick={() => onMark(lead.id, { mark: 'dismissed', on: !lead.dismissed_at })}
          >
            {lead.dismissed_at ? 'Put Back' : 'Not Interested'}
          </button>
          {lead.website && (
            <a
              className="console-quiet"
              href={siteHref(lead.website)}
              target="_blank"
              rel="noreferrer"
              title={lead.website}
            >
              Their Website
            </a>
          )}
        </div>
        {conversationError ? (
          <p className="console-trouble">{conversationError}</p>
        ) : !conversation ? (
          <div className="console-talk" aria-hidden="true">
            <SkeletonBar className="w-3/4 rounded-[22px]" height="h-24" />
            <SkeletonBar className="ml-auto w-2/3 rounded-[22px]" height="h-20" />
          </div>
        ) : conversation.length ? (
          <div className="console-talk">
            {conversation.map(entry => (
              <Message key={entry.id} entry={entry} lead={lead} />
            ))}
          </div>
        ) : (
          <p className="text-[17px] text-paper-soft">Nothing they wrote is on the record.</p>
        )}
      </Panel>
      <Panel color="blue">
        <ReplyBox
          key={lead.id}
          lead={lead}
          conversation={conversation}
          templates={templates}
          sending={sending}
          onSend={onSend}
        />
      </Panel>
    </div>
  )
}

export default function InboxView() {
  const { session } = useSession()
  const token = session?.access_token ?? null
  const [view, go, params] = useViewKey(VIEWS)
  const picked = params.get('lead')
  const [showDismissed, setShowDismissed] = useState(false)

  // A wide screen always has somebody open beside the list, so the first row stands in until a pick.
  const [first, setFirst] = useState(null)
  const openId = picked || first

  const { data, error, loading, saving, sending, mark, send, conversation, conversationError } =
    useInboxFeed({ token, enabled: Boolean(token), openId })

  const templates = useMemo(() => data?.templates || [], [data])

  const inView = useMemo(
    () => [...(data?.leads || [])].sort((a, b) => time(heardAt(b)) - time(heardAt(a))),
    [data]
  )

  // The open lead stays listed after Not Interested, so Put Back is still in reach after a misclick.
  const shown = useMemo(
    () => inView.filter(lead => showDismissed || !lead.dismissed_at || lead.id === openId),
    [inView, showDismissed, openId]
  )
  const hidden = inView.some(lead => lead.dismissed_at)

  const open = useMemo(() => inView.find(lead => lead.id === openId) || null, [inView, openId])
  const waiting = inView.filter(lead => !standing(lead)).length

  useEffect(() => {
    if (loading || open) return
    // An address naming somebody who is gone falls back to the list.
    if (picked) go(view, { lead: null })
    if (shown.length) setFirst(shown[0].id)
  }, [loading, open, picked, shown, view, go])

  const head = (
    <PageHead title="Inbox">
      {!loading && data && waiting > 0 && <Badge tone="warn">{waiting} Waiting</Badge>}
      {hidden && (
        <button type="button" className="console-pill" onClick={() => setShowDismissed(on => !on)}>
          {showDismissed ? 'Hide Not Interested' : 'Show Not Interested'}
        </button>
      )}
    </PageHead>
  )

  if (error && !data) {
    return (
      <>
        {head}
        <SectionNotice title="The Inbox Did Not Load">{error}</SectionNotice>
      </>
    )
  }

  return (
    <>
      {head}
      <ConsoleError>{error}</ConsoleError>
      <PickSplit
        wide
        open={Boolean(picked && inView.some(lead => lead.id === picked))}
        list={
          loading ? (
            <SkeletonRows rows={6} height={104} />
          ) : shown.length ? (
            <>
              <ul className="console-rows">
                {shown.map(lead => (
                  <InboxRow
                    key={lead.id}
                    lead={lead}
                    open={lead.id === openId}
                    onOpen={() => go(view, { lead: lead.id })}
                  />
                ))}
              </ul>
              {data && !data.complete && (
                <p className="px-2 text-[15px] text-paper-soft">
                  The newest people only. The oldest are past what one read carries.
                </p>
              )}
            </>
          ) : (
            <p className="console-none">
              {hidden
                ? 'Everybody here is marked Not Interested.'
                : 'Nobody has sent an enquiry yet.'}
            </p>
          )
        }
      >
        {open ? (
          <Reading
            lead={open}
            conversation={conversation}
            conversationError={conversationError}
            templates={templates}
            saving={saving}
            sending={sending}
            onMark={mark}
            onSend={send}
            onClose={() => go(view, { lead: null })}
          />
        ) : (
          <Panel color="blue" busy={loading}>
            <p className="m-auto max-w-[20rem] text-center text-[19px] font-semibold">
              {loading ? '' : 'What somebody writes opens here, with the reply under it.'}
            </p>
          </Panel>
        )}
      </PickSplit>
    </>
  )
}
