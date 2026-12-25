import { m } from 'framer-motion'
import { ArrowUp, Mail, Phone, RotateCcw, X } from 'lucide-react'
import {
  COMPANY_PHONE,
  COMPANY_PHONE_HREF,
  SUPPORT_EMAIL,
} from '@constants/navigation/NavigationConstants'
import { COMPOSER_MAX_PX, MAX_CHARS } from '@constants/live-chat/LiveChatConstants'
import { EASE } from '@constants/animations/AnimationConstants'
import Portrait from '@components/people/Portrait'
import { BIO_NAME } from '@lib/utils/mail/BioUtility.js'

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

function Bubble({ turn, index }) {
  const mine = turn.role === 'visitor'

  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE, delay: Math.min(index, 1) * 0.04 }}
      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
    >
      <div className={`tu-msg max-w-[88%] space-y-2 ${mine ? 'is-you' : 'is-me'}`}>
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
export default function LiveChatConversation({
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
      <div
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
            className={`flex ${control} shrink-0 cursor-pointer touch-manipulation items-center justify-center text-[color:var(--paper-ink-mute)] transition-colors duration-150 hover:bg-[color:var(--surface-2)] hover:text-[color:var(--paper-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent`}
            aria-label="Start Over"
            title="Start Over"
          >
            <RotateCcw className={roomy ? 'h-5 w-5' : 'h-4 w-4'} strokeWidth={1.5} />
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          className={`flex ${control} shrink-0 cursor-pointer touch-manipulation items-center justify-center text-[color:var(--paper-ink-mute)] transition-colors duration-150 hover:bg-[color:var(--surface-2)] hover:text-[color:var(--paper-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent`}
          aria-label="Close Chat"
        >
          <X className={roomy ? 'h-5 w-5' : 'h-4 w-4'} strokeWidth={1.5} />
        </button>
      </div>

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
                    className={`w-full cursor-pointer touch-manipulation text-left leading-snug text-[color:var(--paper-ink)] ring-1 ring-[color:var(--paper-hairline-strong)] transition-colors duration-150 hover:bg-[color:var(--surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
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
          <Bubble key={turn.id} turn={turn} index={index} />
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
            className={`tu-chat-field min-h-[48px] w-full flex-1 resize-none px-4 py-2.5 text-[16px] leading-snug disabled:cursor-not-allowed disabled:opacity-60`}
          />
          <button
            type="button"
            onClick={() => onSay(draft)}
            disabled={sending || !draft.trim()}
            className={`flex shrink-0 cursor-pointer touch-manipulation items-center justify-center bg-[color:var(--accent-fill)] text-[color:var(--on-accent)] transition-[background-color,opacity,transform] duration-150 hover:bg-[color:var(--accent-fill-hi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40 ${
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
                className="flex h-11 touch-manipulation items-center justify-center gap-2 text-[14px] font-medium text-[color:var(--paper-ink)] ring-1 ring-[color:var(--paper-hairline-strong)] transition-colors duration-150 active:bg-[color:var(--surface-2)]"
              >
                <Mail className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Email Trenton
              </a>
              <a
                href={COMPANY_PHONE_HREF}
                className="flex h-11 touch-manipulation items-center justify-center gap-2 text-[14px] font-medium text-[color:var(--paper-ink)] ring-1 ring-[color:var(--paper-hairline-strong)] transition-colors duration-150 active:bg-[color:var(--surface-2)]"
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
