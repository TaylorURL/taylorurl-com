import { useEffect, useMemo, useRef, useState } from 'react'
import { faultMessage } from '@utils/errors/FaultUtility'
import { useSession } from '@hooks/sessions/useSession'
import { useToast } from '@hooks/chrome/useToast'
import { useInboxFeed } from '@hooks/console/useInboxFeed'
import { dayIn, formatInstant } from '@lib/utils/time/ZoneUtility.js'
import { fillTemplate, TEMPLATE_LIMITS, unfilled } from '@lib/utils/leads/TemplateUtility.js'
import { Area } from '../../../../components/console/Area'
import { ConsoleError } from '../../../../components/console/ConsoleError'
import { ConsolePage } from '../../../../components/console/ConsolePage'
import { ConsoleSplit } from '../../../../components/console/ConsoleSplit'
import { Panel } from '../../../../components/console/Panel'
import { PanelBody } from '../../../../components/console/PanelBody'
import { PanelFoot } from '../../../../components/console/PanelFoot'
import { SectionNotice } from '../../../../components/console/SectionNotice'
import { SkeletonList } from '../../../../components/console/SkeletonList'
import { useViewKey } from '../../../../hooks/console/useViewKey'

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

const time = value => (value ? new Date(value).getTime() : 0)

function who(lead) {
  return lead.business || lead.name || lead.email || lead.phone || 'Unnamed'
}

function heardAt(lead) {
  return lead.said?.at || lead.last_seen || lead.first_seen
}

function words(lead) {
  if (lead.said?.text) return lead.said.text
  const note = typeof lead.note === 'string' ? lead.note.trim() : ''
  return note || null
}

// `contacted_at` is stamped by every answer, so a lead is handled once that is newer than their last message.
function handled(lead) {
  const answered = time(lead.contacted_at)
  if (!answered) return false
  return answered >= time(lead.last_seen)
}

function standing(lead) {
  if (lead.dismissed_at) return 'Not interested'
  if (lead.unsubscribed_at) return 'Unsubscribed'
  if (handled(lead)) return 'Handled'
  return null
}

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
  const tags = [doorName(lead.source), state].filter(Boolean)
  return (
    <li>
      <button
        type="button"
        aria-current={open ? 'true' : undefined}
        onClick={onOpen}
        className="console-enquiry"
      >
        <span className="flex min-w-0 items-baseline justify-between gap-3">
          <span
            className={`truncate text-[16px] font-semibold ${state ? 'text-paper-soft' : 'text-ink-paper'}`}
          >
            {who(lead)}
          </span>
          <span className="shrink-0 text-[14px] text-paper-soft">{rowWhen(heardAt(lead))}</span>
        </span>
        {said && (
          <span className="line-clamp-2 whitespace-pre-line text-[15px] leading-snug text-paper-soft [overflow-wrap:anywhere]">
            {said}
          </span>
        )}
        {tags.length > 0 && (
          <span className="text-paper-faint truncate text-[14px]">{tags.join(' · ')}</span>
        )}
      </button>
    </li>
  )
}

function Message({ entry, lead }) {
  const theirs = entry.from === 'them'
  const from = theirs ? who(lead) : entry.by || 'TaylorURL'
  const door = entry.kind === 'note' ? doorName(lead.source) : null
  return (
    <article className="grid gap-0.5 px-5 py-3.5">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 text-[14px]">
        <span className={`text-[15px] font-semibold ${theirs ? 'text-ink-paper' : 'text-accent'}`}>
          {from}
          {door && <span className="text-paper-faint font-normal"> · {door}</span>}
        </span>
        <span className="text-paper-faint">{when(entry.at)}</span>
      </header>
      {entry.subject && <p className="text-paper-faint text-[14px]">{entry.subject}</p>}
      <p className="mt-1 max-w-[44rem] whitespace-pre-line text-[16px] leading-[1.55] text-ink-paper [overflow-wrap:anywhere]">
        {entry.body}
      </p>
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
      <p className="px-5 text-[15px] text-paper-soft">
        There is no address to write to.
        {lead.phone && (
          <>
            {' Call them on '}
            <a className="console-link" href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`}>
              {lead.phone}
            </a>
            .
          </>
        )}
      </p>
    )
  }
  if (lead.unsubscribed_at) {
    return (
      <p className="px-5 text-[15px] text-paper-soft">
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
    <form onSubmit={submit} className="grid gap-3 px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 truncate text-[15px] font-semibold">Reply to {lead.email}</p>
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
        rows={8}
        maxLength={TEMPLATE_LIMITS.body}
        value={body}
        onChange={event => setBody(event.target.value)}
        placeholder="Write your reply"
        aria-label="Message"
        className="console-field resize-y leading-relaxed"
      />
      {fault && <p className="console-label text-[color:var(--warn)]">{fault}</p>}
      <div className="flex items-center gap-4">
        <button type="submit" disabled={!ready} className="console-button">
          {sending ? 'Sending' : 'Send Reply'}
        </button>
        {standingBlanks.length > 0 && (
          <p className="console-label text-[color:var(--warn)]">
            Still blank: {standingBlanks.join(', ')}. Fill each one in before it goes.
          </p>
        )}
      </div>
    </form>
  )
}

function Fact({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="console-label text-paper-faint">{label}</dt>
      <dd className="mt-0.5 truncate text-[15px] text-ink-paper">{children}</dd>
    </div>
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
}) {
  const state = standing(lead)
  const done = handled(lead)
  const busy = saving === lead.id
  const bodyRef = useRef(null)
  const scrolledFor = useRef(null)

  // The newest message is at the bottom, next to the reply box, so the conversation opens there.
  useEffect(() => {
    if (!conversation || scrolledFor.current === lead.id) return
    scrolledFor.current = lead.id
    const scroller = bodyRef.current?.closest('.console-card-body')
    if (scroller) scroller.scrollTop = scroller.scrollHeight
  }, [conversation, lead.id])

  return (
    <Panel title={who(lead)} aside={state}>
      <div className="border-hair-paper grid gap-3 border-b px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="console-quiet"
            disabled={busy}
            aria-pressed={done}
            onClick={() => onMark(lead.id, { mark: 'contacted', on: !done })}
          >
            {done ? 'Mark Not Handled' : 'Mark Handled'}
          </button>
          <button
            type="button"
            className="console-quiet"
            disabled={busy}
            aria-pressed={Boolean(lead.dismissed_at)}
            onClick={() => onMark(lead.id, { mark: 'dismissed', on: !lead.dismissed_at })}
          >
            {lead.dismissed_at ? 'Put Back' : 'Not Interested'}
          </button>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          {lead.name && lead.business && <Fact label="Contact">{lead.name}</Fact>}
          {lead.phone && (
            <Fact label="Phone">
              <a className="console-link" href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`}>
                {lead.phone}
              </a>
            </Fact>
          )}
          {lead.website && (
            <Fact label="Website">
              <a
                className="console-link"
                href={siteHref(lead.website)}
                target="_blank"
                rel="noreferrer"
              >
                {lead.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
              </a>
            </Fact>
          )}
          {lead.town && <Fact label="Town">{lead.town}</Fact>}
        </dl>
      </div>
      <PanelBody>
        <div ref={bodyRef} className="grid pb-5">
          {conversationError ? (
            <p className="console-label px-5 py-4 text-[color:var(--warn)]">{conversationError}</p>
          ) : !conversation ? (
            <SkeletonList rows={3} />
          ) : conversation.length ? (
            <div className="divide-y divide-[color:var(--paper-hairline)]">
              {conversation.map(entry => (
                <Message key={entry.id} entry={entry} lead={lead} />
              ))}
            </div>
          ) : (
            <p className="px-5 text-[15px] text-paper-soft">Nothing they wrote is on the record.</p>
          )}
          <div className="border-hair-paper border-t pt-4">
            <ReplyBox
              key={lead.id}
              lead={lead}
              conversation={conversation}
              templates={templates}
              sending={sending}
              onSend={onSend}
            />
          </div>
        </div>
      </PanelBody>
    </Panel>
  )
}

export default function InboxView() {
  const { session } = useSession()
  const token = session?.access_token ?? null
  const [view, go, params] = useViewKey(VIEWS)
  const openId = params.get('lead')
  const [showDismissed, setShowDismissed] = useState(false)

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

  useEffect(() => {
    if (loading || open) return
    if (shown.length) go(view, { lead: shown[0].id })
  }, [loading, open, shown, view, go])

  if (error && !data) return <SectionNotice>{error}</SectionNotice>

  return (
    <ConsolePage
      areas={error ? ['views', 'work'] : ['work']}
      rows={error ? 'auto minmax(0,1fr)' : 'minmax(0,1fr)'}
    >
      {error && (
        <Area area="views">
          <ConsoleError>{error}</ConsoleError>
        </Area>
      )}

      <ConsoleSplit
        area="work"
        list={
          <Panel
            title="Enquiries"
            loading={loading}
            aside={
              hidden && (
                <button
                  type="button"
                  className="console-link"
                  aria-pressed={showDismissed}
                  onClick={() => setShowDismissed(on => !on)}
                >
                  {showDismissed ? 'Hide Not Interested' : 'Show Not Interested'}
                </button>
              )
            }
          >
            <PanelBody>
              {loading ? (
                <SkeletonList rows={6} />
              ) : shown.length ? (
                <ul className="divide-y divide-[color:var(--paper-hairline)]">
                  {shown.map(lead => (
                    <InboxRow
                      key={lead.id}
                      lead={lead}
                      open={lead.id === openId}
                      onOpen={() => go(view, { lead: lead.id })}
                    />
                  ))}
                </ul>
              ) : (
                <div className="console-none grid justify-items-center gap-3">
                  <p>
                    {hidden
                      ? 'Everybody here is marked Not Interested.'
                      : 'Nobody has sent an enquiry yet.'}
                  </p>
                  {hidden && (
                    <button
                      type="button"
                      className="console-quiet"
                      onClick={() => setShowDismissed(true)}
                    >
                      Show Not Interested
                    </button>
                  )}
                </div>
              )}
            </PanelBody>
            {data && !data.complete && (
              <PanelFoot>
                The newest people only. The oldest are past what one read carries.
              </PanelFoot>
            )}
          </Panel>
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
          />
        ) : (
          <Panel title="Conversation" loading={loading}>
            <p className="console-none">
              {loading ? '' : 'Open somebody to read what they said and answer them.'}
            </p>
          </Panel>
        )}
      </ConsoleSplit>
    </ConsolePage>
  )
}
