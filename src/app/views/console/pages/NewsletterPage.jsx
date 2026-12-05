import { useCallback, useEffect, useMemo, useState } from 'react'
import { m } from 'framer-motion'
import { ArrowLeft, ArrowDown, ArrowUp, Eye, Plus, Send, Trash2, X } from 'lucide-react'
import { fadeInUp } from '@constants/animations'
import { useSession } from '@hooks/useSession'
import { useNewsletterFeed } from '@hooks/useNewsletterFeed'
import {
  Badge,
  ConsoleError,
  ConsolePage,
  EmptyRow,
  Panel,
  PanelFoot,
  SectionNotice,
  SkeletonBar,
  SkeletonRows,
  StatCard,
  ViewNav,
} from '../ui'
import { useView } from '../lib/views'
import { CLIENT, PROSPECT } from '../../../../../lib/mail/audience.js'
import { BUTTON, CELL, FIELD, MONO_LABEL, QUIET, SELECT, TH } from '../lib/tokens'
import { fullCount, percent } from '../../analytics/lib/format'
import { ZONE } from '@lib/time/zone.js'

/**
 * Where an issue is written, read as it will arrive, sent, and read back for
 * what it did.
 *
 * The page holds two views of one job. The list is every issue and where each
 * stands; opening one replaces it with the composer, because an editor sharing
 * a screen with the table it came from is an editor two columns wide.
 *
 * What an issue did once it landed - opened, clicked, bounced - sits on the
 * same row as the issue. It used to be a table of its own on the subscriber
 * list, a tab away from the issues it was about, so the question asked from
 * here was answered somewhere else. Sent is this system's own fact, that the
 * transport accepted the message; everything after it is the recipient's,
 * reported by Resend as it happens, so a row fills in over the hours after an
 * issue goes rather than all at once.
 *
 * The draft is held here and written back on save rather than on each
 * keystroke. A letter is written in passes - a paragraph moved, a heading
 * reworded, a link pasted and fixed - and a field that saves as it is typed
 * records every half-finished state of it as the issue.
 *
 * What a reader will receive is composed by the server, against a real person
 * on the list, and shown in both the parts a message carries. A preview drawn
 * here would be a third renderer agreeing with neither of the two that send.
 *
 * Nothing on this page is what stops a draft going out. The endpoint refuses
 * to send anything that is not marked ready and refuses an issue that has
 * already gone, and the table refuses to let a sent issue be rewritten; this
 * is the surface those rules are worked through.
 */

/** How each status reads on a row. */
const STATUS = {
  draft: { label: 'Draft', tone: 'plain' },
  scheduled: { label: 'Ready', tone: 'accent' },
  sent: { label: 'Sent', tone: 'good' },
}

/** The six blocks an issue is built from, in the order the buttons offer them. */
const BLOCKS = [
  { type: 'heading', label: 'Heading' },
  { type: 'paragraph', label: 'Paragraph' },
  { type: 'list', label: 'List' },
  { type: 'button', label: 'Button' },
  { type: 'image', label: 'Image' },
  { type: 'divider', label: 'Divider' },
]

/**
 * The two sides of the list, and the words the console names each one with.
 *
 * The keys come from the module that decides which side an address is on, so a
 * marker the composer writes is one the send reads back.
 */
const SIDES = [
  { key: CLIENT, label: 'Clients', name: 'clients' },
  { key: PROSPECT, label: 'Prospects', name: 'prospects' },
]

/** A new block of each type, with the fields its editor writes. */
function blankBlock(type) {
  switch (type) {
    case 'heading':
      return { type: 'heading', text: '', level: 2 }
    case 'paragraph':
      return { type: 'paragraph', text: '' }
    case 'list':
      return { type: 'list', items: [''], ordered: false }
    case 'button':
      return { type: 'button', text: '', href: '' }
    case 'image':
      return { type: 'image', src: '', alt: '', width: '', height: '' }
    default:
      return { type: 'divider' }
  }
}

/** The web address a title suggests, offered while the field is untouched. */
function slugFrom(title) {
  return String(title ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** A day, in the shortest form that still names it. */
function day(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-US', {
    timeZone: ZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

/**
 * A stamp in the shape a datetime field takes, which is local time with no
 * zone on it. `toISOString` is UTC and would move the date a person picked.
 */
function forField(value) {
  if (!value) return ''
  const when = new Date(value)
  if (Number.isNaN(when.getTime())) return ''
  const pad = number => String(number).padStart(2, '0')
  return `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}T${pad(when.getHours())}:${pad(when.getMinutes())}`
}

function StatusBadge({ status }) {
  const known = STATUS[status]
  return <Badge tone={known ? known.tone : 'plain'}>{known ? known.label : status}</Badge>
}

/**
 * A share of an issue, shown as a rate with the count that made it.
 *
 * A rate on its own hides how many it was taken over, and eleven per cent of
 * nine is a different fact from eleven per cent of nine hundred. An issue that
 * has not gone out has nothing to take a share of, and says so with a dash
 * rather than a nought.
 */
function Share({ part, whole, rate, tone, loading }) {
  if (loading) return <SkeletonBar className="ml-auto w-14" />
  if (!whole) return <span className="text-paper-faint">—</span>
  return (
    <span className="whitespace-nowrap">
      <span
        className={`font-mono tabular-nums ${part ? tone || 'text-ink-paper' : 'text-paper-faint'}`}
      >
        {percent(rate)}
      </span>
      <span className={`${MONO_LABEL} text-paper-faint ml-1.5`}>{fullCount(part)}</span>
    </span>
  )
}

/**
 * A block marked for one side of the list, or marked for neither.
 *
 * The absence of the field is what says a block reaches everybody, so an
 * unmarked block drops the key rather than holding an empty string: an issue
 * with nothing marked carries the shape of an issue that cannot be marked.
 */
function withAudience(block, audience) {
  const next = { ...block }
  if (audience) next.audience = audience
  else delete next.audience
  return next
}

/** One block's own fields, which differ by type and nothing else. */
function BlockTypeFields({ block, onChange }) {
  const set = patch => onChange({ ...block, ...patch })

  if (block.type === 'divider') {
    return <p className="text-paper-faint text-[13px]">A rule across the column.</p>
  }

  if (block.type === 'heading') {
    return (
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <label className="grid gap-1.5">
          <span className={`${MONO_LABEL} text-paper-faint`}>Text</span>
          <input
            type="text"
            value={block.text ?? ''}
            onChange={event => set({ text: event.target.value })}
            className={FIELD}
          />
        </label>
        <label className="grid gap-1.5">
          <span className={`${MONO_LABEL} text-paper-faint`}>Level</span>
          <select
            value={block.level === 3 ? '3' : '2'}
            onChange={event => set({ level: Number(event.target.value) })}
            className={`${SELECT} w-full`}
          >
            <option value="2">Section</option>
            <option value="3">Sub-Section</option>
          </select>
        </label>
      </div>
    )
  }

  if (block.type === 'paragraph') {
    return (
      <label className="grid gap-1.5">
        <span className={`${MONO_LABEL} text-paper-faint`}>Text</span>
        <textarea
          rows={4}
          value={block.text ?? ''}
          onChange={event => set({ text: event.target.value })}
          className={`${FIELD} resize-y`}
        />
      </label>
    )
  }

  if (block.type === 'button') {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className={`${MONO_LABEL} text-paper-faint`}>Label</span>
          <input
            type="text"
            value={block.text ?? ''}
            onChange={event => set({ text: event.target.value })}
            className={FIELD}
          />
        </label>
        <label className="grid gap-1.5">
          <span className={`${MONO_LABEL} text-paper-faint`}>Link</span>
          <input
            type="text"
            value={block.href ?? ''}
            onChange={event => set({ href: event.target.value })}
            placeholder="https://www.taylorurl.com/work"
            className={FIELD}
          />
        </label>
      </div>
    )
  }

  if (block.type === 'image') {
    return (
      <div className="grid gap-3">
        <label className="grid gap-1.5">
          <span className={`${MONO_LABEL} text-paper-faint`}>Source</span>
          <input
            type="text"
            value={block.src ?? ''}
            onChange={event => set({ src: event.target.value })}
            placeholder="https://www.taylorurl.com/notes/cover.png"
            className={FIELD}
          />
        </label>
        <label className="grid gap-1.5">
          <span className={`${MONO_LABEL} text-paper-faint`}>Alt Text</span>
          <input
            type="text"
            value={block.alt ?? ''}
            onChange={event => set({ alt: event.target.value })}
            className={FIELD}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Width</span>
            <input
              type="number"
              min="1"
              value={block.width ?? ''}
              onChange={event => set({ width: event.target.value })}
              className={FIELD}
            />
          </label>
          <label className="grid gap-1.5">
            <span className={`${MONO_LABEL} text-paper-faint`}>Height</span>
            <input
              type="number"
              min="1"
              value={block.height ?? ''}
              onChange={event => set({ height: event.target.value })}
              className={FIELD}
            />
          </label>
        </div>
        <p className="text-paper-faint text-[13px] leading-relaxed">
          Mail clients strip SVG and most of them block images until a reader allows them, so use a
          PNG and write alt text that carries the point on its own.
        </p>
      </div>
    )
  }

  const items = Array.isArray(block.items) ? block.items : []
  return (
    <div className="grid gap-3">
      <label className="flex items-center gap-2.5 text-[13px] text-paper-soft">
        <input
          type="checkbox"
          checked={block.ordered === true}
          onChange={event => set({ ordered: event.target.checked })}
          className="h-3.5 w-3.5 flex-shrink-0 accent-[color:var(--accent-fill)]"
        />
        <span>Number the items</span>
      </label>
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          <input
            type="text"
            value={item}
            onChange={event =>
              set({ items: items.map((held, at) => (at === index ? event.target.value : held)) })
            }
            className={FIELD}
          />
          <button
            type="button"
            onClick={() => set({ items: items.filter((held, at) => at !== index) })}
            className="text-paper-faint inline-flex h-7 w-7 flex-shrink-0 cursor-pointer items-center justify-center hover:text-[color:var(--danger)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">Remove item {index + 1}</span>
          </button>
        </div>
      ))}
      <span>
        <button type="button" onClick={() => set({ items: [...items, ''] })} className={QUIET}>
          <Plus className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          Add Item
        </button>
      </span>
    </div>
  )
}

/**
 * One block's editor: the side of the list it is written for, then the fields
 * its own type carries.
 *
 * Every type carries a side, so the control sits once above the type's fields
 * rather than in each of the six. A sent issue is read rather than written,
 * and the control is absent there with the rest of the editing furniture.
 */
function BlockFields({ block, final, onChange }) {
  const side = SIDES.some(one => one.key === block.audience) ? block.audience : ''

  return (
    <div className="grid gap-3">
      {!final && (
        <label className="grid gap-1.5">
          <span className={`${MONO_LABEL} text-paper-faint`}>Audience</span>
          <select
            value={side}
            onChange={event => onChange(withAudience(block, event.target.value))}
            className={`${SELECT} w-full`}
          >
            <option value="">Everybody</option>
            {SIDES.map(one => (
              <option key={one.key} value={one.key}>
                {one.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <BlockTypeFields block={block} onChange={onChange} />
    </div>
  )
}

/** The list of issues and the form that starts one; and, inside an issue, the writing, the preview and the sending. */
const ISSUE_VIEWS = [
  { key: 'issues', label: 'Issues' },
  { key: 'new', label: 'New Issue' },
]
const WRITING_VIEWS = [
  { key: 'write', label: 'Write' },
  { key: 'preview', label: 'Preview' },
  { key: 'sending', label: 'Sending' },
]

export default function NewsletterPage() {
  const { session } = useSession()
  const token = session?.access_token ?? null
  const {
    data,
    error,
    loading,
    results,
    resultsError,
    resultsLoading,
    acting,
    open,
    compose,
    act,
    send,
  } = useNewsletterFeed({
    token,
    enabled: Boolean(token),
  })

  const [draft, setDraft] = useState(null)
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [when, setWhen] = useState('')
  const [preview, setPreview] = useState(null)
  const [previewing, setPreviewing] = useState(false)
  const [part, setPart] = useState('html')
  const [side, setSide] = useState(CLIENT)
  const [arming, setArming] = useState(null)
  const [outcome, setOutcome] = useState(null)

  const issues = data?.issues || []
  const audience = data?.audience ?? { client: 0, prospect: 0, total: 0 }
  const drafts = issues.filter(issue => issue.status === 'draft').length
  const ready = issues.filter(issue => issue.status === 'scheduled').length
  const sent = issues.filter(issue => issue.status === 'sent').length
  const editing = Boolean(draft)
  const final = draft?.status === 'sent'
  // The view is one set inside an issue and another outside it, and the
  // address falls back to the front of whichever set it lands in.
  const [view, go] = useView(editing ? WRITING_VIEWS : ISSUE_VIEWS)
  const draftId = draft?.id ?? null

  // What came back to each sent issue, by id. A draft has no row here and its
  // cells stay empty, which is the truth about it rather than a gap.
  const outcomes = useMemo(
    () => new Map((results?.issues || []).map(row => [row.id, row])),
    [results]
  )
  // The list's reach as one figure each: every open and every click against
  // everything that left, over every issue sent.
  const reach = useMemo(() => {
    const sum = { sent: 0, opened: 0, clicked: 0 }
    for (const row of results?.issues || []) {
      sum.sent += row.sent || 0
      sum.opened += row.opened || 0
      sum.clicked += row.clicked || 0
    }
    return sum
  }, [results])
  const openRate = reach.sent ? (reach.opened / reach.sent) * 100 : null
  const clickRate = reach.sent ? (reach.clicked / reach.sent) * 100 : null

  // The row on the list is the one the endpoint answers for. Holding the
  // status in the draft alone would leave a sent issue still offering its send
  // button until the page was left and opened again.
  const standing = draft ? (issues.find(issue => issue.id === draft.id) ?? draft) : null

  const load = useCallback(
    async id => {
      const issue = await open(id)
      if (!issue) return
      setDraft(issue)
      setTitle(issue.title || '')
      setSlug(issue.slug || '')
      setWhen(forField(issue.scheduled_for))
      setPreview(null)
      setOutcome(null)
      setArming(null)
    },
    [open]
  )

  // A draft that has just been sent is finished, and the composer holding it
  // open over an editor nothing can write to is a screen that invites the
  // attempt. The list is where a sent issue is read from.
  useEffect(() => {
    if (standing?.status === 'sent' && draft && draft.status !== 'sent') {
      setDraft({ ...draft, status: 'sent' })
    }
  }, [standing, draft])

  const blocks = Array.isArray(draft?.body) ? draft.body : []
  const setBlocks = next => setDraft(held => ({ ...held, body: next }))

  const copy = preview?.copies?.[side] ?? null
  const sideName = SIDES.find(one => one.key === side)?.name ?? side

  const submitNew = async event => {
    event.preventDefault()
    const answer = await act({ action: 'create', title, slug: slug || slugFrom(title) }, 'create')
    if (!answer?.issue) return
    setTitle('')
    setSlug('')
    await load(answer.issue.id)
  }

  const submitSave = async event => {
    event.preventDefault()
    const answer = await act(
      {
        action: 'save',
        id: draft.id,
        title: draft.title,
        slug: draft.slug,
        preheader: draft.preheader,
        body: blocks,
      },
      'save'
    )
    if (answer?.issue) setDraft(answer.issue)
  }

  const openPreview = useCallback(async () => {
    if (!draftId) return
    setPreviewing(true)
    setPart('html')
    setSide(CLIENT)
    setPreview(await compose(draftId))
    setPreviewing(false)
  }, [compose, draftId])

  // The preview composes itself the first time the view is opened, and
  // again on request once the issue has been changed under it.
  useEffect(() => {
    if (editing && view === 'preview' && !preview && !previewing) openPreview()
  }, [editing, view, preview, previewing, openPreview])

  const submitReady = async () => {
    const answer = await act(
      { action: 'ready', id: draft.id, scheduled_for: when ? new Date(when).toISOString() : null },
      'ready'
    )
    if (answer?.issue) setDraft(held => ({ ...held, ...answer.issue }))
  }

  const submitUnready = async () => {
    const answer = await act({ action: 'unready', id: draft.id }, 'unready')
    if (answer?.issue) setDraft(held => ({ ...held, ...answer.issue }))
  }

  const submitSend = async () => {
    setArming(null)
    const answer = await send(draft.id)
    if (answer) setOutcome(answer)
  }

  const submitRemove = async id => {
    setArming(null)
    const answer = await act({ action: 'remove', id }, `remove-${id}`)
    if (answer && draft?.id === id) setDraft(null)
  }

  if (error && !data) return <SectionNotice>{error}</SectionNotice>

  if (editing) {
    const status = standing?.status ?? 'draft'
    return (
      <ConsolePage>
        <ConsoleError>{error}</ConsoleError>

        <m.div {...fadeInUp} className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => setDraft(null)} className={QUIET}>
            <ArrowLeft className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            All Issues
          </button>
          <StatusBadge status={status} />
        </m.div>

        <ViewNav views={WRITING_VIEWS} current={view} onPick={go} label="Issue views" />

        {view === 'write' ? (
          <form onSubmit={submitSave}>
            <Panel title="The Issue">
              <div className="grid gap-3 px-5 py-4">
                <label className="grid gap-1.5">
                  <span className={`${MONO_LABEL} text-paper-faint`}>Subject</span>
                  <input
                    required
                    type="text"
                    value={draft.title ?? ''}
                    disabled={final}
                    onChange={event => setDraft({ ...draft, title: event.target.value })}
                    className={FIELD}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span className={`${MONO_LABEL} text-paper-faint`}>Preheader</span>
                  <input
                    type="text"
                    value={draft.preheader ?? ''}
                    disabled={final}
                    onChange={event => setDraft({ ...draft, preheader: event.target.value })}
                    placeholder="the line an inbox shows after the subject"
                    className={FIELD}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span className={`${MONO_LABEL} text-paper-faint`}>Web Address</span>
                  <input
                    required
                    type="text"
                    value={draft.slug ?? ''}
                    disabled={final}
                    onChange={event => setDraft({ ...draft, slug: event.target.value })}
                    className={`${FIELD} font-mono text-[12px]`}
                  />
                  <span className="text-paper-faint text-[13px]">
                    /notes/{draft.slug || 'the-address'}
                  </span>
                </label>
              </div>
            </Panel>

            <div className="mt-4 grid gap-4">
              {blocks.map((block, index) => (
                <Panel
                  key={index}
                  title={BLOCKS.find(kind => kind.type === block.type)?.label ?? block.type}
                  aside={
                    final ? null : (
                      <span className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => {
                            const next = [...blocks]
                            next.splice(index - 1, 0, next.splice(index, 1)[0])
                            setBlocks(next)
                          }}
                          className="text-paper-faint inline-flex h-7 w-7 cursor-pointer items-center justify-center hover:text-[color:var(--accent)] disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="sr-only">Move up</span>
                        </button>
                        <button
                          type="button"
                          disabled={index === blocks.length - 1}
                          onClick={() => {
                            const next = [...blocks]
                            next.splice(index + 1, 0, next.splice(index, 1)[0])
                            setBlocks(next)
                          }}
                          className="text-paper-faint inline-flex h-7 w-7 cursor-pointer items-center justify-center hover:text-[color:var(--accent)] disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="sr-only">Move down</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBlocks(blocks.filter((held, at) => at !== index))}
                          className="text-paper-faint inline-flex h-7 w-7 cursor-pointer items-center justify-center hover:text-[color:var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="sr-only">Remove block</span>
                        </button>
                      </span>
                    )
                  }
                >
                  <div className="grid gap-3 px-5 py-4">
                    <BlockFields
                      block={block}
                      final={final}
                      onChange={next =>
                        setBlocks(blocks.map((held, at) => (at === index ? next : held)))
                      }
                    />
                  </div>
                </Panel>
              ))}

              {!final && (
                <Panel title="Add a Block">
                  <div className="flex flex-wrap gap-2 px-5 py-4">
                    {BLOCKS.map(kind => (
                      <button
                        key={kind.type}
                        type="button"
                        onClick={() => setBlocks([...blocks, blankBlock(kind.type)])}
                        className={QUIET}
                      >
                        <Plus className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                        {kind.label}
                      </button>
                    ))}
                  </div>
                  <PanelFoot>
                    <button type="submit" disabled={acting === 'save'} className={BUTTON}>
                      {acting === 'save' ? 'Saving' : 'Save Issue'}
                    </button>
                  </PanelFoot>
                </Panel>
              )}
            </div>
          </form>
        ) : null}

        {view === 'preview' ? (
          <Panel
            title="Preview"
            aside={
              preview?.recipient
                ? `both copies, with the unsubscribe link built for ${preview.recipient.email}`
                : preview
                  ? 'nobody on the list to compose for'
                  : undefined
            }
            loading={previewing}
          >
            <div className="grid gap-3 px-5 py-4">
              {preview?.copies ? (
                <div className="grid gap-3">
                  <p className={`${MONO_LABEL} text-paper-faint`}>Subject</p>
                  <p className="text-[14px] text-ink-paper">{preview.subject}</p>
                  <span className="inline-flex gap-2">
                    {SIDES.map(one => (
                      <button
                        key={one.key}
                        type="button"
                        onClick={() => setSide(one.key)}
                        className={side === one.key ? BUTTON : QUIET}
                      >
                        {one.label}
                      </button>
                    ))}
                  </span>
                  <span className="inline-flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPart('html')}
                      className={part === 'html' ? BUTTON : QUIET}
                    >
                      Laid Out
                    </button>
                    <button
                      type="button"
                      onClick={() => setPart('text')}
                      className={part === 'text' ? BUTTON : QUIET}
                    >
                      Plain Text
                    </button>
                  </span>
                  {copy?.empty ? (
                    <p className="text-[13px] leading-relaxed text-paper-soft">
                      No block in this issue is written for {sideName}, so their copy carries
                      nothing.
                    </p>
                  ) : part === 'html' ? (
                    <iframe
                      title="The message as it will arrive"
                      sandbox=""
                      srcDoc={copy?.html}
                      className="border-hair-paper h-[60dvh] w-full rounded-sm border bg-white"
                    />
                  ) : (
                    <pre className="border-hair-paper h-[60dvh] overflow-auto whitespace-pre-wrap rounded-sm border bg-[color:var(--paper-field)] p-4 font-mono text-[12px] leading-relaxed text-ink-paper">
                      {copy?.text}
                    </pre>
                  )}
                </div>
              ) : preview ? (
                <p className="text-[13px] leading-relaxed text-paper-soft">
                  Nobody on the list has asked for the newsletter yet, so there is no address to
                  compose this against. A message is previewed for a real recipient because the
                  unsubscribe link is built from their own token.
                </p>
              ) : null}
            </div>
            <PanelFoot>
              <span>
                Both parts of the message, composed for the first person on the list, with the
                unsubscribe link their copy will carry.
              </span>
              <button type="button" onClick={openPreview} disabled={previewing} className={QUIET}>
                <Eye className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                Compose Again
              </button>
            </PanelFoot>
          </Panel>
        ) : null}

        {view === 'sending' ? (
          <Panel
            title="Sending"
            aside={`${fullCount(audience.total)} on the list`}
            loading={loading}
          >
            <div className="grid gap-3 px-5 py-4">
              {final ? (
                <p className="text-[13px] leading-relaxed text-paper-soft">
                  This issue went out on {day(standing?.sent_at)}. It stays as it was received.
                </p>
              ) : (
                <>
                  <label className="grid gap-1.5">
                    <span className={`${MONO_LABEL} text-paper-faint`}>Send On</span>
                    <input
                      type="datetime-local"
                      value={when}
                      onChange={event => setWhen(event.target.value)}
                      disabled={status === 'scheduled'}
                      className={FIELD}
                    />
                  </label>
                  <p className="text-[13px] leading-relaxed text-paper-soft">
                    {status === 'scheduled'
                      ? when
                        ? 'This issue goes out on the date above, or now if you send it.'
                        : 'This issue is ready. It goes out when you send it.'
                      : 'A draft cannot be sent. Mark it ready first; leave the date empty to send it by hand.'}
                  </p>
                </>
              )}

              {outcome && (
                <p className="text-[13px] leading-relaxed text-paper-soft">
                  {fullCount(outcome.sent)} sent, {fullCount(outcome.failed)} failed,{' '}
                  {fullCount(outcome.remaining)} still to go.
                </p>
              )}
            </div>

            {!final && (
              <PanelFoot>
                {status === 'scheduled' ? (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={acting === 'unready'}
                      onClick={submitUnready}
                      className={QUIET}
                    >
                      {acting === 'unready' ? 'Reopening' : 'Reopen Draft'}
                    </button>
                    {arming === 'send' ? (
                      <>
                        <button
                          type="button"
                          disabled={acting === 'send'}
                          onClick={submitSend}
                          className={BUTTON}
                        >
                          {acting === 'send'
                            ? 'Sending'
                            : `Send to ${fullCount(audience.total)} People`}
                        </button>
                        <button type="button" onClick={() => setArming(null)} className={QUIET}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={acting === 'send' || audience.total === 0}
                        onClick={() => setArming('send')}
                        className={BUTTON}
                      >
                        <Send className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                        Send Now
                      </button>
                    )}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={acting === 'ready' || blocks.length === 0}
                    onClick={submitReady}
                    className={BUTTON}
                  >
                    {acting === 'ready' ? 'Marking Ready' : 'Mark Ready'}
                  </button>
                )}
              </PanelFoot>
            )}
          </Panel>
        ) : null}
      </ConsolePage>
    )
  }

  return (
    <ConsolePage>
      <ConsoleError>{error}</ConsoleError>

      <m.div {...fadeInUp} className="console-stats" aria-busy={loading || resultsLoading}>
        <StatCard
          label="Subscribers"
          value={fullCount(audience.total)}
          caption={`${fullCount(audience.client)} clients, ${fullCount(audience.prospect)} prospects`}
          tone="accent"
          loading={loading}
        />
        <StatCard
          label="Drafts"
          value={fullCount(drafts)}
          caption="still being written"
          loading={loading}
        />
        <StatCard
          label="Ready"
          value={fullCount(ready)}
          caption="waiting to go out"
          loading={loading}
        />
        <StatCard
          label="Sent"
          value={fullCount(sent)}
          caption="issues gone out"
          loading={loading}
        />
        {/* The two readings of the list as a whole. Every issue's own share is
            on its row; these are the same counts added up, so a change in how
            the list is doing reads before any one issue is opened. */}
        <StatCard
          label="Opened"
          value={percent(openRate)}
          caption={reach.sent ? `of ${fullCount(reach.sent)} messages sent` : 'nothing sent yet'}
          tone={reach.opened ? 'good' : 'plain'}
          loading={resultsLoading}
        />
        <StatCard
          label="Clicked"
          value={percent(clickRate)}
          caption="followed a link"
          tone={reach.clicked ? 'good' : 'plain'}
          loading={resultsLoading}
        />
      </m.div>

      <ViewNav
        views={[
          { key: 'issues', label: 'Issues', count: issues.length, loading },
          { key: 'new', label: 'New Issue' },
        ]}
        current={view}
        onPick={go}
        label="Newsletter views"
      />

      {view === 'new' ? (
        <Panel title="New Issue">
          <form onSubmit={submitNew}>
            <div className="grid gap-3 px-5 py-4">
              <label className="grid gap-1.5">
                <span className={`${MONO_LABEL} text-paper-faint`}>Subject</span>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={event => setTitle(event.target.value)}
                  placeholder="What the inbox shows"
                  className={FIELD}
                />
              </label>
              <label className="grid gap-1.5">
                <span className={`${MONO_LABEL} text-paper-faint`}>Web Address</span>
                <input
                  type="text"
                  value={slug}
                  onChange={event => setSlug(event.target.value)}
                  placeholder={slugFrom(title) || 'taken from the subject'}
                  className={`${FIELD} font-mono text-[12px]`}
                />
              </label>
            </div>
            <PanelFoot>
              <button type="submit" disabled={acting === 'create'} className={BUTTON}>
                <Plus className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                {acting === 'create' ? 'Creating' : 'Start Writing'}
              </button>
            </PanelFoot>
          </form>
        </Panel>
      ) : (
        <Panel title="Issues" aside={`${fullCount(issues.length)} written`} loading={loading}>
          <div className="overflow-x-auto">
            {/* Measured columns rather than shared-out ones: a title takes the
                width a title needs, and the three readings of what came back
                sit close enough to the count they are read against. */}
            <table className="w-full min-w-[800px] border-collapse text-[13px]" aria-busy={loading}>
              <thead>
                <tr>
                  <th scope="col" className={TH}>
                    Issue
                  </th>
                  <th scope="col" className={TH}>
                    Status
                  </th>
                  <th scope="col" className={TH}>
                    Date
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Sent
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Opened
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Clicked
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Bounced
                  </th>
                  <th scope="col" className={`${TH} w-[4rem]`}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <SkeletonRows cols={8} rows={4} />
                ) : issues.length ? (
                  issues.map(issue => {
                    // A row that has gone out waits on the second read for its
                    // three shares; one that has not has nothing to wait for.
                    const outcome = outcomes.get(issue.id)
                    const waiting = issue.status === 'sent' && resultsLoading
                    return (
                      <tr key={issue.id} className="border-hair-paper border-t align-top">
                        <td className={CELL}>
                          <button
                            type="button"
                            onClick={() => load(issue.id)}
                            title={issue.title}
                            className="block max-w-[18rem] cursor-pointer truncate text-left text-ink-paper hover:text-[color:var(--accent)]"
                          >
                            {issue.title}
                          </button>
                          <p className="text-paper-faint max-w-[18rem] truncate font-mono text-[12px]">
                            /notes/{issue.slug}
                          </p>
                        </td>
                        <td className={CELL}>
                          <StatusBadge status={issue.status} />
                        </td>
                        <td className={`${CELL} whitespace-nowrap text-paper-soft`}>
                          {day(issue.sent_at || issue.scheduled_for || issue.created_at)}
                        </td>
                        <td className={`${CELL} whitespace-nowrap text-right text-paper-soft`}>
                          {issue.sent ? fullCount(issue.sent) : '—'}
                          {issue.failed ? (
                            <span className="text-[color:var(--danger)]">
                              {' '}
                              +{fullCount(issue.failed)} failed
                            </span>
                          ) : null}
                        </td>
                        <td className={`${CELL} text-right`}>
                          <Share
                            part={outcome?.opened}
                            whole={outcome?.sent}
                            rate={outcome?.open_rate}
                            tone="text-[color:var(--good)]"
                            loading={waiting}
                          />
                        </td>
                        <td className={`${CELL} text-right`}>
                          <Share
                            part={outcome?.clicked}
                            whole={outcome?.sent}
                            rate={outcome?.click_rate}
                            tone="text-[color:var(--good)]"
                            loading={waiting}
                          />
                        </td>
                        <td className={`${CELL} text-right`}>
                          <Share
                            part={outcome?.bounced}
                            whole={outcome?.sent}
                            rate={outcome?.bounce_rate}
                            tone="text-[color:var(--warn)]"
                            loading={waiting}
                          />
                        </td>
                        <td className={`${CELL} text-right`}>
                          {issue.status === 'sent' ? null : arming === issue.id ? (
                            <span className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={acting === `remove-${issue.id}`}
                                onClick={() => submitRemove(issue.id)}
                                className={`${QUIET} text-[color:var(--danger)] hover:text-[color:var(--danger)]`}
                              >
                                Discard
                              </button>
                              <button
                                type="button"
                                onClick={() => setArming(null)}
                                className={QUIET}
                              >
                                Keep
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setArming(issue.id)}
                              className="text-paper-faint inline-flex h-7 w-7 cursor-pointer items-center justify-center hover:text-[color:var(--danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span className="sr-only">Discard {issue.title}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })
                ) : (
                  <EmptyRow cols={8}>No issues yet. Start one in the New Issue view.</EmptyRow>
                )}
              </tbody>
            </table>
          </div>
          {resultsError ? (
            <PanelFoot>
              <p className="leading-relaxed text-[color:var(--warn)]">{resultsError}</p>
            </PanelFoot>
          ) : sent ? (
            <PanelFoot>
              <p className="leading-relaxed">
                Opened, clicked and bounced are Resend&apos;s readings, written on as they arrive,
                so a row fills in over the hours after an issue goes rather than all at once. An
                open is counted when a mail client fetches the message&apos;s pictures, which some
                do before anybody reads them and others never do, so it runs low and says less than
                the click beside it.
              </p>
            </PanelFoot>
          ) : null}
        </Panel>
      )}
    </ConsolePage>
  )
}
