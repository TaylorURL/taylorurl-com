import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowUp, Mail, MessageSquare, Phone, RotateCcw, X } from 'lucide-react'
import {
  COMPANY_PHONE,
  COMPANY_PHONE_HREF,
  SUPPORT_EMAIL,
} from '@constants/navigation/NavigationConstants'
import { assistantUp, dropThread, sendTurn, threadHeld } from '@services/live-chat/LiveChatService'
import { EASE } from '@constants/animations/AnimationConstants'
import { useScrollLock } from '@hooks/scroll/useScrollLock'
import { useMediaQuery } from '@hooks/chrome/useMediaQuery'
import Portrait from '@components/people/Portrait'
import { BIO_NAME } from '@lib/utils/mail/BioUtility.js'
import { faultMessage } from '@utils/errors/FaultUtility'

// No `data-ground` on either shell: a ground fixes light colors on its subtree,
// which would paint a white box over a dark theme.

const MAX_CHARS = 2000
const COMPOSER_MAX_PX = 132
const HANDHELD = '(max-width: 639px)'

// Read while rendering, not after an effect, so a phone never flashes the corner card first.
function useHandheld() {
  return useMediaQuery(HANDHELD, { readWhileRendering: true })
}

/**
 * The visual viewport's top and height while `active`, so the sheet stays above the on-screen
 * keyboard (`dvh` does not shrink for it). Null where there is no visual viewport.
 * @param {boolean} active
 * @returns {{ top: number, height: number }|null}
 */
function useVisibleViewport(active) {
  const [box, setBox] = useState(null)

  useEffect(() => {
    if (!active) return undefined
    const view = window.visualViewport
    if (!view) return undefined

    const sync = () => setBox({ top: view.offsetTop, height: view.height })
    sync()
    view.addEventListener('resize', sync)
    view.addEventListener('scroll', sync)
    return () => {
      view.removeEventListener('resize', sync)
      view.removeEventListener('scroll', sync)
    }
  }, [active])

  return active ? box : null
}

/**
 * Whether the assistant is up: null until asked. A no is asked again when the tab returns.
 * Only one probe runs at a time, and a late no never overrides a yes.
 * @returns {[boolean|null, () => void]} the answer, and a way to mark it down after a failed turn
 */
function useAssistant() {
  const [up, setUp] = useState(null)
  const answer = useRef(null)
  const asking = useRef(false)

  const ask = useCallback(signal => {
    if (asking.current) return
    asking.current = true
    assistantUp({ signal })
      .then(said => {
        if (answer.current === true) return
        answer.current = said
        setUp(said)
      })
      .catch(() => {})
      .finally(() => {
        asking.current = false
      })
  }, [])

  useEffect(() => {
    const leaving = new AbortController()
    ask(leaving.signal)
    const back = () => {
      if (document.visibilityState === 'visible' && answer.current === false) ask(leaving.signal)
    }
    document.addEventListener('visibilitychange', back)
    return () => {
      leaving.abort()
      document.removeEventListener('visibilitychange', back)
    }
  }, [ask])

  const down = useCallback(() => {
    answer.current = false
    setUp(false)
  }, [])

  return [up, down]
}

function openerFor(pathname) {
  const path = pathname || '/'
  if (path.startsWith('/start')) {
    return 'Happy to talk through what a site would involve while you fill in the form. What does the business do?'
  }
  if (path.startsWith('/work') || path.startsWith('/portfolio')) {
    return 'Ask me anything about the work on this page, or about a site for your own shop.'
  }
  if (path.startsWith('/contact')) {
    return 'Every message that comes through here gets read. Anything I can answer while you write it?'
  }
  if (path.startsWith('/blog') || path.startsWith('/articles')) {
    return 'Ask me anything about this, or about a site for your own business.'
  }
  return 'Ask me anything about the work, and I will pass you to Trenton when you need a person.'
}

// Each names its subject: the greeting is never sent, so the assistant gets these with no context.
const PROMPTS = [
  'What would a site for my shop involve?',
  'Can you redo the website I already have?',
  'What is included after a site launches?',
]

const now = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

function Typing() {
  return (
    <div className="flex items-center gap-1.5 px-1 py-1" aria-hidden="true">
      {[0, 1, 2].map(index => (
        <m.span
          key={index}
          className="block h-1.5 w-1.5 rounded-full bg-[color:var(--paper-ink-mute)]"
          animate={{ opacity: [0.25, 1, 0.25] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: EASE, delay: index * 0.16 }}
        />
      ))}
    </div>
  )
}

function Bubble({ turn, index, roomy }) {
  const mine = turn.role === 'visitor'

  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE, delay: Math.min(index, 1) * 0.04 }}
      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
    >
      <div
        className={`max-w-[88%] space-y-2 px-3.5 py-2.5 leading-relaxed ${
          roomy ? 'text-[15px]' : 'text-[14px]'
        } ${
          mine
            ? 'bg-[color:var(--accent-fill)] text-[color:var(--on-accent)]'
            : 'bg-[color:var(--surface-2)] text-[color:var(--paper-ink)]'
        }`}
        style={{
          borderRadius: 'var(--r-card)',
          borderBottomRightRadius: mine ? 'var(--r-tiny)' : undefined,
          borderBottomLeftRadius: mine ? undefined : 'var(--r-tiny)',
        }}
      >
        {String(turn.body)
          .split(/\n{2,}/)
          .map((line, part) => (
            <p key={part}>{line}</p>
          ))}
      </div>
    </m.div>
  )
}

// `roomy` is the phone sheet. Its composer stays at 16px because mobile Safari zooms in on smaller fields.
function Conversation({
  roomy,
  turns,
  sending,
  fault,
  draft,
  pathname,
  composerRef,
  streamRef,
  onSay,
  onGrow,
  onKeyed,
  onRestart,
  onClose,
}) {
  const empty = turns.length === 0
  const control = roomy ? 'h-11 w-11' : 'h-8 w-8'

  return (
    <>
      <header
        className={`flex shrink-0 items-center gap-3 border-b border-[color:var(--paper-hairline)] px-4 ${
          roomy ? 'py-2.5' : 'py-3.5'
        }`}
      >
        <Portrait size={36} alt="" eager />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold leading-tight text-[color:var(--paper-ink)]">
            {BIO_NAME}
          </span>
          <span className="block truncate text-[12px] leading-tight text-[color:var(--paper-ink-mute)]">
            Assistant
          </span>
        </span>

        {!empty && (
          <button
            type="button"
            onClick={onRestart}
            className={`flex ${control} shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[var(--r-tiny)] text-[color:var(--paper-ink-mute)] transition-colors duration-150 hover:bg-[color:var(--surface-2)] hover:text-[color:var(--paper-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent`}
            aria-label="Start Over"
            title="Start Over"
          >
            <RotateCcw className={roomy ? 'h-5 w-5' : 'h-4 w-4'} strokeWidth={1.5} />
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          className={`flex ${control} shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[var(--r-tiny)] text-[color:var(--paper-ink-mute)] transition-colors duration-150 hover:bg-[color:var(--surface-2)] hover:text-[color:var(--paper-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent`}
          aria-label="Close Chat"
        >
          <X className={roomy ? 'h-5 w-5' : 'h-4 w-4'} strokeWidth={1.5} />
        </button>
      </header>

      <div
        ref={streamRef}
        className={`flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 ${
          roomy ? 'py-5' : 'py-4'
        }`}
      >
        {empty && (
          <m.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, ease: EASE }}
            className="space-y-4"
          >
            <p
              className={`leading-relaxed text-[color:var(--paper-ink)] ${
                roomy ? 'text-[15px]' : 'text-[14px]'
              }`}
            >
              {openerFor(pathname)}
            </p>

            <ul className="space-y-2 pt-1">
              {PROMPTS.map((prompt, index) => (
                <m.li
                  key={prompt}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: EASE, delay: 0.08 + index * 0.06 }}
                >
                  <button
                    type="button"
                    onClick={() => onSay(prompt)}
                    className={`w-full cursor-pointer touch-manipulation rounded-[var(--r-control)] text-left leading-snug text-[color:var(--paper-ink)] ring-1 ring-[color:var(--paper-hairline-strong)] transition-colors duration-150 hover:bg-[color:var(--surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                      roomy ? 'px-4 py-3 text-[15px]' : 'px-3 py-2 text-[13px]'
                    }`}
                  >
                    {prompt}
                  </button>
                </m.li>
              ))}
            </ul>
          </m.div>
        )}

        {turns.map((turn, index) => (
          <Bubble key={turn.id} turn={turn} index={index} roomy={roomy} />
        ))}

        {sending && <Typing />}

        {fault && (
          <p role="alert" className="text-[13px] leading-snug text-[color:var(--danger-on-paper)]">
            {fault}
          </p>
        )}

        <div aria-live="polite" className="sr-only">
          {sending ? 'Thinking' : turns.at(-1)?.role === 'assistant' ? turns.at(-1).body : ''}
        </div>
      </div>

      <div className="shrink-0 border-t border-[color:var(--paper-hairline)] px-3 py-3">
        <div className="flex items-end gap-2">
          <label className="sr-only" htmlFor="live-chat-message">
            Your message
          </label>
          <textarea
            id="live-chat-message"
            ref={composerRef}
            rows={1}
            value={draft}
            onChange={onGrow}
            onKeyDown={onKeyed}
            disabled={sending}
            placeholder="Ask a question"
            maxLength={MAX_CHARS}
            style={{ maxHeight: `${COMPOSER_MAX_PX}px` }}
            className={`field flex-1 resize-none py-2.5 leading-snug disabled:opacity-60 ${
              roomy ? 'text-[16px]' : ''
            }`}
          />
          <button
            type="button"
            onClick={() => onSay(draft)}
            disabled={sending || !draft.trim()}
            className={`flex shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[var(--r-control)] bg-[color:var(--accent-fill)] text-[color:var(--on-accent)] transition-[background-color,opacity,transform] duration-150 hover:bg-[color:var(--accent-fill-hi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40 ${
              roomy ? 'h-12 w-12' : 'h-11 w-11'
            }`}
            aria-label="Send"
          >
            <ArrowUp className={roomy ? 'h-5 w-5' : 'h-4 w-4'} strokeWidth={2} />
          </button>
        </div>

        {roomy ? (
          <div className="pt-2.5">
            <p className="px-1 pb-2 text-[12px] leading-snug text-[color:var(--paper-ink-faint)]">
              An assistant, not Trenton.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="flex h-11 touch-manipulation items-center justify-center gap-2 rounded-[var(--r-control)] text-[14px] font-medium text-[color:var(--paper-ink)] ring-1 ring-[color:var(--paper-hairline-strong)] transition-colors duration-150 active:bg-[color:var(--surface-2)]"
              >
                <Mail className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Email Trenton
              </a>
              <a
                href={COMPANY_PHONE_HREF}
                className="flex h-11 touch-manipulation items-center justify-center gap-2 rounded-[var(--r-control)] text-[14px] font-medium text-[color:var(--paper-ink)] ring-1 ring-[color:var(--paper-hairline-strong)] transition-colors duration-150 active:bg-[color:var(--surface-2)]"
              >
                <Phone className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Call Trenton
              </a>
            </div>
          </div>
        ) : (
          <p className="px-1 pt-2 text-[12px] leading-snug text-[color:var(--paper-ink-faint)]">
            An assistant, not Trenton. Reach Trenton at{' '}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="underline underline-offset-2 hover:text-[color:var(--paper-ink-mute)]"
            >
              {SUPPORT_EMAIL}
            </a>{' '}
            or{' '}
            <a
              href={COMPANY_PHONE_HREF}
              className="underline underline-offset-2 hover:text-[color:var(--paper-ink-mute)]"
            >
              {COMPANY_PHONE}
            </a>
            .
          </p>
        )}
      </div>
    </>
  )
}

export default function LiveChat({ startOpen = false }) {
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [fault, setFault] = useState(null)

  const launcher = useRef(null)
  const sheet = useRef(null)
  const composer = useRef(null)
  const stream = useRef(null)
  const greeted = useRef(false)
  const leaving = useRef(null)

  const handheld = useHandheld()
  const reducedMotion = useReducedMotion()
  const visible = useVisibleViewport(open && handheld)
  const [up, wentDown] = useAssistant()

  // Opening on a phone would cover the Live page, which exists to explain the chat.
  useEffect(() => {
    if (up !== true || greeted.current) return
    greeted.current = true
    if (startOpen && !handheld) setOpen(true)
  }, [up, startOpen, handheld])

  // Aborted on unmount so a closed tab reads as a cancelled send, not an unreachable assistant.
  useEffect(() => {
    const controller = new AbortController()
    leaving.current = controller
    return () => controller.abort()
  }, [])

  const pathname = typeof window === 'undefined' ? '/' : window.location.pathname

  const say = useCallback(
    async body => {
      const asked = body.trim()
      if (!asked || sending) return

      const mine = now()
      setFault(null)
      setDraft('')
      setTurns(held => [...held, { id: mine, role: 'visitor', body: asked }])
      setSending(true)

      try {
        const { reply, offline } = await sendTurn({
          message: asked,
          path: pathname,
          signal: leaving.current?.signal,
        })
        setTurns(held => [...held, { id: now(), role: 'assistant', body: reply }])
        if (offline) wentDown()
      } catch (cause) {
        if (cause.name === 'AbortError') return
        // Nothing was sent, so the turn is removed and the words go back in the box.
        setTurns(held => held.filter(turn => turn.id !== mine))
        setDraft(asked)
        // Shown in the thread because the phone sheet covers anything drawn elsewhere.
        setFault(faultMessage(cause, 'That message did not reach the assistant. Send it again.'))
      } finally {
        setSending(false)
      }
    },
    [pathname, sending, wentDown]
  )

  // The keyboard height counts too: it pushes the last turn out of view.
  useEffect(() => {
    if (!open) return
    const box = stream.current
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' })
  }, [turns, sending, open, visible?.height])

  // On a phone, focusing the field would raise the keyboard over the suggested questions,
  // so the sheet itself takes focus instead.
  useEffect(() => {
    if (!open) return undefined
    if (handheld) {
      sheet.current?.focus({ preventScroll: true })
      return undefined
    }
    const timer = setTimeout(() => composer.current?.focus(), 260)
    return () => clearTimeout(timer)
  }, [open, handheld])

  useEffect(() => {
    if (!open) return
    const close = event => {
      if (event.key !== 'Escape') return
      setOpen(false)
      launcher.current?.focus()
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [open])

  useScrollLock(open && handheld)

  // Sized from its content, so a restored draft after a failed send gets the right height too.
  useEffect(() => {
    const box = composer.current
    if (!box) return
    box.style.height = 'auto'
    box.style.height = `${Math.min(box.scrollHeight, COMPOSER_MAX_PX)}px`
  }, [draft, open])

  const grow = event => setDraft(event.target.value.slice(0, MAX_CHARS))

  // On a phone, return adds a line; the send button sends.
  const keyed = event => {
    if (handheld || event.key !== 'Enter' || event.shiftKey) return
    event.preventDefault()
    say(draft)
  }

  const restart = () => {
    dropThread()
    setTurns([])
    setFault(null)
    if (!handheld) composer.current?.focus()
  }

  const dismiss = () => {
    setOpen(false)
    launcher.current?.focus()
  }

  // The prerender never gets a yes, so the widget stays out of static markup. If the assistant
  // goes down mid-thread, an open panel stays until closed, since its replies hold the contact details.
  if (up !== true && !open) return null

  const resumed = Boolean(threadHeld())

  const body = (
    <Conversation
      roomy={handheld}
      turns={turns}
      sending={sending}
      fault={fault}
      draft={draft}
      pathname={pathname}
      composerRef={composer}
      streamRef={stream}
      onSay={say}
      onGrow={grow}
      onKeyed={keyed}
      onRestart={restart}
      onClose={dismiss}
    />
  )

  return (
    <>
      <AnimatePresence>
        {open &&
          (handheld ? (
            <m.div
              key="sheet"
              ref={sheet}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Chat with the TaylorURL assistant"
              initial={reducedMotion ? { opacity: 0 } : { transform: 'translateY(100%)' }}
              animate={reducedMotion ? { opacity: 1 } : { transform: 'translateY(0%)' }}
              exit={reducedMotion ? { opacity: 0 } : { transform: 'translateY(100%)' }}
              transition={{ duration: reducedMotion ? 0 : 0.34, ease: EASE }}
              style={visible ? { top: visible.top, height: visible.height } : undefined}
              className="fixed inset-x-0 top-0 z-[var(--z-modal)] flex h-[100dvh] flex-col overflow-hidden bg-[color:var(--surface-1)] focus:outline-none"
            >
              {body}
            </m.div>
          ) : (
            <m.div
              key="panel"
              role="dialog"
              aria-label="Chat with the TaylorURL assistant"
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.3, ease: EASE }}
              style={{ transformOrigin: 'bottom right', borderRadius: 'var(--r-feature)' }}
              /* Sits above the back-to-top button as well as the launcher, so it covers neither. */
              className="fixed bottom-40 right-6 z-[var(--z-drawer)] flex max-h-[min(34rem,calc(100dvh-12rem))] w-[min(23.5rem,calc(100vw-3rem))] flex-col overflow-hidden bg-[color:var(--surface-1)] shadow-[var(--lift)] ring-1 ring-[color:var(--paper-hairline)]"
            >
              {body}
            </m.div>
          ))}
      </AnimatePresence>

      <m.button
        ref={launcher}
        type="button"
        onClick={() => setOpen(was => !was)}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.34, ease: EASE, delay: 0.4 }}
        whileTap={{ scale: 0.94 }}
        aria-expanded={open}
        aria-label={open ? 'Close Chat' : 'Chat with the Assistant'}
        className="fixed bottom-6 right-4 z-[var(--z-drawer)] flex h-14 w-14 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-[color:var(--accent-fill)] text-[color:var(--on-accent)] shadow-[var(--lift)] transition-colors duration-200 hover:bg-[color:var(--accent-fill-hi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 sm:right-6"
      >
        <AnimatePresence mode="wait" initial={false}>
          {open ? (
            <m.span
              key="close"
              initial={{ opacity: 0, rotate: -60 }}
              animate={{ opacity: 1, rotate: 0 }}
              exit={{ opacity: 0, rotate: 60 }}
              transition={{ duration: 0.18, ease: EASE }}
            >
              <X className="h-5 w-5" strokeWidth={2} />
            </m.span>
          ) : (
            <m.span
              key="open"
              initial={{ opacity: 0, rotate: 60 }}
              animate={{ opacity: 1, rotate: 0 }}
              exit={{ opacity: 0, rotate: -60 }}
              transition={{ duration: 0.18, ease: EASE }}
            >
              <MessageSquare className="h-5 w-5" strokeWidth={2} />
            </m.span>
          )}
        </AnimatePresence>

        {!open && resumed && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 block h-3 w-3 rounded-full bg-[color:var(--good-fill)] ring-2 ring-[color:var(--paper)]"
          />
        )}
      </m.button>
    </>
  )
}
