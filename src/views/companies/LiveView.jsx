import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { Message } from '@components/site/Message'
import SEO from '@components/seo/SEO'
import { breadcrumbSchema } from '@constants/seo/SEOConstants'
import {
  COMPANY_PHONE,
  COMPANY_PHONE_HREF,
  START_LINK,
  SUPPORT_EMAIL,
} from '@constants/navigation/NavigationConstants'
import { assistantUpNow } from '@services/live-chat/LiveChatService'
import './Live.css'

const QUESTIONS = [
  'What does a build involve?',
  'What is included after it launches?',
  'Who are the sites for?',
  'Whose name is the domain in?',
]

// The layout draws the chat's corner button only while the assistant answers, so the button being
// there is the sign that it is up.
const cornerButton = () => document.querySelector('.tu-chat-open')

/** Runs `then` with the first thing `find` returns, now or once the page has drawn it. */
function whenDrawn(find, then) {
  const now = find()
  if (now) {
    then(now)
    return () => {}
  }
  const watch = new MutationObserver(() => {
    const drawn = find()
    if (!drawn) return
    watch.disconnect()
    then(drawn)
  })
  watch.observe(document.body, { childList: true, subtree: true })
  return () => watch.disconnect()
}

// The chat keeps its own draft, so the question goes in the way typing would.
function type(field, text) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, text)
  field.dispatchEvent(new Event('input', { bubbles: true }))
  field.focus({ preventScroll: true })
}

/**
 * Whether the assistant can be offered, and a way to open its chat with a question typed in it.
 * @returns {[boolean, (question?: string) => void]}
 */
function useAssistantChat() {
  const [down, setDown] = useState(false)
  const leave = useRef(() => {})

  useEffect(() => {
    let gone = false
    assistantUpNow().then(up => {
      if (!gone && !up && !cornerButton()) setDown(true)
    })
    const stop = whenDrawn(cornerButton, () => setDown(false))
    return () => {
      gone = true
      stop()
      leave.current()
    }
  }, [])

  const ask = useCallback(question => {
    leave.current()
    leave.current = whenDrawn(cornerButton, button => {
      const field = () => document.getElementById('live-chat-message')
      if (!field()) button.click()
      leave.current = whenDrawn(field, box => question && type(box, question))
    })
  }, [])

  return [!down, ask]
}

// The chat is mounted by the layout, which opens it here when it shows as a side panel. Live.css
// sets that panel inside the blue message.

export default function LiveView() {
  const [offered, ask] = useAssistantChat()

  return (
    <>
      <SEO
        title="Live: Ask About Your Site Any Time"
        description="An assistant on hand day and night to answer questions about a custom website from TaylorURL, and to put you in front of Trenton Taylor when you want a number."
        path="/live"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Live', path: '/live' },
          ]),
        ]}
      />

      <Band ground="pale" className={`tu-live ${offered ? 'has-chat' : ''}`.trim()}>
        <div className="tu-live-head">
          <h1>Ask about your site any time.</h1>
          <p>
            {offered && 'The assistant answers first, at any hour. It is a program. '}
            Call, text or send the form, and it comes to me.
          </p>
        </div>

        {offered && (
          <div className="tu-msg is-you tu-live-talk">
            <div className="tu-on-blue">
              <h2>Ask the assistant</h2>
              <ul>
                {QUESTIONS.map(question => (
                  <li key={question}>
                    <Message as="button" type="button" onClick={() => ask(question)}>
                      {question}
                    </Message>
                  </li>
                ))}
              </ul>
              <button type="button" className="tu-act is-text" onClick={() => ask()}>
                Type your own question
              </button>
            </div>
          </div>
        )}

        <div className="tu-live-reach">
          <ul>
            <li>
              <a className="tu-act is-fill" href={COMPANY_PHONE_HREF} data-call-place="cta">
                <b>Call me</b>
                <span>{COMPANY_PHONE}</span>
              </a>
            </li>
            <li>
              <a className="tu-act is-fill" href={COMPANY_PHONE_HREF.replace('tel:', 'sms:')}>
                <b>Text me</b>
                <span>{COMPANY_PHONE}</span>
              </a>
            </li>
            <li>
              <Link className="tu-act is-fill" to={START_LINK.to}>
                <b>Send the form</b>
                <span>{START_LINK.label}</span>
              </Link>
            </li>
          </ul>
          <p>
            Email works too: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
          </p>
        </div>
      </Band>

      {offered && (
        <Band ground="navy" className="tu-live-limits">
          <Answer as="h2">What the assistant leaves to me</Answer>
          <div>
            <p>
              Your price, your dates, and anything about your specific shop. Leave an address in the
              box and it reaches me while you are still on the page.
            </p>
            <p>
              It will not quote a price it cannot stand behind, promise a date, or talk about
              anybody else it has worked with. When it does not know, it says so.
            </p>
          </div>
        </Band>
      )}
    </>
  )
}
