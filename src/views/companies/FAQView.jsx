import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { ClientShot } from '@components/site/ClientShot'
import { Closing } from '@components/site/Closing'
import { Fields } from '@components/site/Fields'
import { Message } from '@components/site/Message'
import { Opening } from '@components/site/Opening'
import { Question } from '@components/site/Question'
import SEO from '@components/seo/SEO'
import { ABOUT } from '@constants/pages/AboutConstants'
import { PORTFOLIO_AVERAGES, PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { breadcrumbSchema, faqSchema } from '@utils/seo/SchemaUtility'
import { retryable } from '@services/loading/RetryImageService'
import './FAQ.css'

const FAQ_CATEGORIES = [
  {
    title: 'Getting started',
    questions: [
      {
        q: 'What does a website cost?',
        a: 'It depends on the project. A site is one fee to build, paid once before the work begins, and a monthly that covers hosting and everything after launch. Booking, ordering, a shop, the tools behind them, the ad tracking, and the monitoring are built as part of the site rather than billed on top of it, so what moves the price is how big the whole project is. Send me a line about the business and you get both figures in writing before any work starts. You pay nothing to ask.',
      },
      {
        q: 'Who do you build websites for?',
        a: 'Small businesses around Baytown and Houston. Live right now: a barber shop, a print shop, a barge fleeting yard on the bay, an industrial scale repair shop, a real estate agent, and a youth football camp. If you serve a local area and most of your work comes from people near you, you are the kind of client I work with.',
      },
      {
        q: 'How long does a build take?',
        a: 'Most sites are live in two to four weeks. You tell me about the business, I build it, you say what is wrong, I fix it and put it online. What usually moves that date is photos and content coming back slowly, so having those ready is the fastest thing you can do.',
      },
      {
        q: 'What do you need from me to get started?',
        a: 'Your logo if you have one, whatever photos of the work you already have, and half an hour on the phone. I write the copy and design the site. If nothing is ready, I build the content as I go rather than waiting on it.',
      },
      {
        q: 'Can you redesign an existing site?',
        a: 'Yes. I look at what you have, work out which pages are costing you calls, and rebuild it. The layout, the order of the pages, and the words all get rethought, not just the colors.',
      },
    ],
  },
  {
    title: 'How I work',
    questions: [
      {
        q: 'What does ongoing care include?',
        a: 'Hosting, daily backups, security and software updates, changes whenever you need them, and the organic search work every month. If the site throws an error in a visitor’s browser, it reaches me as it happens rather than when somebody calls to tell me.',
      },
      {
        q: 'How is this different from working with an agency?',
        a: 'You text me, and I make the change. There is no account manager and no ticket queue, and a year after launch you are still texting the same number.',
      },
      {
        q: 'Do you use WordPress, Wix, or Squarespace?',
        a: `No. Every site is written from scratch, so there is no theme to update and no plugin to break it at midnight. Across the client sites already live, Google’s PageSpeed test averages ${PORTFOLIO_AVERAGES.mobile} on mobile and ${PORTFOLIO_AVERAGES.desktop} on desktop.`,
      },
      {
        q: 'Can you build more than a basic website?',
        a: 'Yes. Booking, customer accounts, ordering, quote forms, and small back-office screens all get built to fit how the shop already runs, and they talk to the software you already pay for.',
      },
    ],
  },
  {
    title: 'After launch',
    questions: [
      {
        q: 'Who owns what once the site is live?',
        a: 'Your domain is registered in your name and the text, photos, logo and brand marks you supply stay yours. TaylorURL keeps the source code and the platform it runs on, and each project agreement sets that out in full.',
      },
      {
        q: 'Can I update content myself?',
        a: 'On some sites, yes: they come with a simple editor for text and photos. On the rest, you text me the change and it goes live the same day, free. Either way, you are never sitting in a queue waiting to fix a price.',
      },
      {
        q: 'What if I need changes after launch?',
        a: 'Text, photo, and page changes are part of the monthly. A new feature, like a booking system or a whole new section, gets a price before any work starts, so nothing lands on an invoice you did not agree to.',
      },
      {
        q: 'Do you only work with businesses in the Houston area?',
        a: 'No. I am based in Baytown and most clients are around Houston and the bay, but the whole project runs fine by phone, text, and email. Being close enough to come look at the shop is a bonus, not a requirement.',
      },
      {
        q: 'Can I stop the monthly?',
        a: 'Yes, any time. There is no annual term to sign, no notice period, and no cancellation fee. The monthly is what keeps the site hosted, backed up and watched, so it is part of the cost of having the site rather than an add-on to it: the site stays online to the end of the period you have paid for and comes offline after that. If the monthly ever changes you hear about it in writing well before it is charged. Your domain is yours to move anywhere, and the content you gave me is yours to take.',
      },
    ],
  },
]

const ALL = FAQ_CATEGORIES.flatMap(category => category.questions)

/** Words offered under the box. Each is in at least one answer. */
const TRIES = ['cost', 'how long', 'photos', 'domain', 'WordPress', 'monthly']

const wordsOf = typed => typed.toLowerCase().replaceAll("'", '’').split(/\s+/).filter(Boolean)

const holds = ({ q, a }, words) => {
  const text = `${q} ${a}`.toLowerCase()
  return words.every(word => text.includes(word))
}

// The sites named in the answer on who they are for.
const NAMED = [
  ['faded-barber-shop', 'phone'],
  ['impressiva-printing'],
  ['dylan-jordan-real-estate'],
  ['dickinson-bayou-fleeting'],
  ['setx-football'],
].map(([slug, shape]) => ({ shape, project: PORTFOLIO_PROJECTS.find(site => site.slug === slug) }))

function NamedSites() {
  return (
    <ul className="tu-faq-sites">
      {NAMED.map(({ project, shape }) => (
        <li key={project.slug}>
          <Link to={`/portfolio/${project.slug}`}>
            <ClientShot project={project} shape={shape} sizes="(min-width: 900px) 36vw, 100vw" />
            <span>{project.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function Me() {
  return (
    <img
      className="tu-faq-me"
      src="/images/trenton-taylor-photo-720.webp"
      srcSet="/images/trenton-taylor-photo-720.webp 720w, /images/trenton-taylor-photo-1440.webp 1440w"
      sizes="(min-width: 900px) 60vw, 180vw"
      alt={ABOUT.photo.alt}
      width="1440"
      height="786"
      loading="lazy"
      decoding="async"
      {...retryable()}
    />
  )
}

/** The picture that belongs to an answer, by its question. */
const PICTURES = {
  'Who do you build websites for?': NamedSites,
  'How is this different from working with an agency?': Me,
}

/** The text with every looked-for word marked. */
function Marked({ words, children }) {
  if (!words.length) return children
  const any = words.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  return children
    .split(new RegExp(`(${any})`, 'gi'))
    .map((part, index) => (index % 2 ? <mark key={index}>{part}</mark> : part))
}

// Every answer is open in the prerendered page; the box only hides what does not match.
export default function FAQView() {
  const [typed, setTyped] = useState('')
  const answers = useRef(null)
  const words = wordsOf(typed)
  const groups = FAQ_CATEGORIES.map(category => ({
    ...category,
    questions: category.questions.filter(item => holds(item, words)),
  })).filter(category => category.questions.length)
  const found = groups.reduce((sum, category) => sum + category.questions.length, 0)

  const submit = event => {
    event.preventDefault()
    answers.current.scrollIntoView()
    answers.current.focus({ preventScroll: true })
  }

  return (
    <>
      <SEO
        title="FAQ: Small Business Websites in Baytown, TX"
        description="What owners ask before hiring a Baytown web designer: what a website costs, how long a build takes, who owns it afterward, and what happens after launch."
        path="/faq"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'FAQ', path: '/faq' },
          ]),
          faqSchema(ALL),
        ]}
      />

      <Opening
        className="tu-faq-top"
        title="What owners ask before they hire me."
        lead="Timelines, what it costs, who owns the site, and what happens after launch."
      >
        <Fields as="form" role="search" className="tu-faq-find" onSubmit={submit}>
          <div>
            <label htmlFor="faq-find">Find a question</label>
            <input
              id="faq-find"
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Type a word"
              value={typed}
              onChange={event => setTyped(event.target.value)}
              onKeyDown={event => event.key === 'Escape' && setTyped('')}
            />
            <p className="tu-hint" role="status">
              {words.length ? `${found} of ${ALL.length} questions` : `${ALL.length} questions`}
            </p>
          </div>
          <div className="tu-faq-tries">
            {TRIES.map(word => (
              <button
                key={word}
                type="button"
                className="tu-act is-text"
                onClick={() => setTyped(word)}
              >
                {word}
              </button>
            ))}
          </div>
        </Fields>
      </Opening>

      <div ref={answers} tabIndex={-1} className="tu-faq">
        {groups.map(({ title, questions }) => (
          <Band
            key={title}
            ground={title === FAQ_CATEGORIES[1].title ? 'pale' : 'white'}
            className="tu-faq-group"
          >
            <h2>{title}</h2>
            <ul>
              {questions.map(({ q, a }) => {
                const Picture = PICTURES[q]
                return (
                  <li key={q} className={q === ALL[0].q ? 'tu-faq-first' : undefined}>
                    {q === ALL[0].q ? (
                      <Question as="h3">
                        <Marked words={words}>{q}</Marked>
                      </Question>
                    ) : (
                      <Message as="h3" size="large">
                        <Marked words={words}>{q}</Marked>
                      </Message>
                    )}
                    <p>
                      <Marked words={words}>{a}</Marked>
                    </p>
                    {Picture && <Picture />}
                  </li>
                )
              })}
            </ul>
          </Band>
        ))}
        {!found && (
          <Band className="tu-faq-group">
            <h2>Nothing here says that.</h2>
            <div className="tu-acts mt-8">
              <ActionLink href="#text-me">Ask me instead</ActionLink>
              <button type="button" className="tu-act is-text" onClick={() => setTyped('')}>
                Show every question
              </button>
            </div>
          </Band>
        )}
      </div>

      <Closing
        text={
          found
            ? 'Hi Trenton. I have a question your page doesn’t answer.'
            : `Hi Trenton. I have a question about ${typed.trim()}.`
        }
      />
    </>
  )
}
