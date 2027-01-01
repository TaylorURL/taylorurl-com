import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { MessageSquare, X } from 'lucide-react'
import { COMPOSER_MAX_PX, MAX_CHARS } from '@constants/live-chat/LiveChatConstants'
import { assistantUp, dropThread, sendTurn, threadHeld } from '@services/live-chat/LiveChatService'
import { EASE } from '@constants/animations/AnimationConstants'
import { useScrollLock } from '@hooks/scroll/useScrollLock'
import { useMediaQuery } from '@hooks/chrome/useMediaQuery'
import LiveChatConversation from './LiveChatConversation'
import { faultMessage } from '@utils/errors/FaultUtility'
import './LiveChat.css'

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

const now = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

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
  const openedItself = useRef(false)
  const leaving = useRef(null)
  const restarts = useRef(0)

  const handheld = useHandheld()
  const reducedMotion = useReducedMotion()
  const visible = useVisibleViewport(open && handheld)
  const [up, wentDown] = useAssistant()

  // Opening on a phone would cover the Live page, which exists to explain the chat.
  useEffect(() => {
    if (up !== true || greeted.current) return
    greeted.current = true
    if (!startOpen || handheld) return
    openedItself.current = true
    setOpen(true)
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
      const startedAt = restarts.current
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
        if (offline) wentDown()
        // Start Over was pressed while this turn was out, so its thread must not come back.
        if (restarts.current !== startedAt) {
          dropThread()
          return
        }
        setTurns(held => [...held, { id: now(), role: 'assistant', body: reply }])
      } catch (cause) {
        if (cause.name === 'AbortError') return
        // The answer may have been lost after the turn arrived, so the words go back in the box.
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
    // Nobody asked for the panel that opens itself, so it must not move the page to its field.
    const preventScroll = openedItself.current
    openedItself.current = false
    const timer = setTimeout(() => composer.current?.focus({ preventScroll }), 260)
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
    restarts.current += 1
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
    <LiveChatConversation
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
              className="tu tu-chat fixed inset-x-0 top-0 z-[var(--z-modal)] flex h-[100dvh] flex-col overflow-hidden bg-[color:var(--surface-1)] focus:outline-none"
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
              style={{ transformOrigin: 'bottom right' }}
              /* Low in the corner, over its own launcher, so the top of the page stays readable. */
              className="tu tu-chat fixed bottom-6 right-6 z-[calc(var(--z-drawer)+1)] flex max-h-[min(34rem,calc(100dvh-8rem))] w-[min(21.5rem,calc(100vw-3rem))] flex-col overflow-hidden bg-[color:var(--surface-1)] ring-1 ring-[color:var(--paper-hairline)]"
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
        tabIndex={open && !handheld ? -1 : undefined}
        aria-label={open ? 'Close Chat' : 'Chat with the Assistant'}
        className={`tu-chat tu-chat-open ${open ? 'is-behind' : ''} fixed bottom-6 right-4 z-[var(--z-drawer)] flex h-14 w-14 cursor-pointer touch-manipulation items-center justify-center bg-[color:var(--accent-fill)] text-[color:var(--on-accent)] transition-colors duration-200 hover:bg-[color:var(--accent-fill-hi)] focus-visible:outline-none sm:right-6`}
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
