import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { ClientShot } from '@components/site/ClientShot'
import { Closing } from '@components/site/Closing'
import { Fields } from '@components/site/Fields'
import { Opening } from '@components/site/Opening'
import SEO from '@components/seo/SEO'
import { PORTFOLIO_AVERAGES, PORTFOLIO_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { breadcrumbSchema, faqSchema } from '@utils/seo/SchemaUtility'
import './FAQ.css'

const FAQ_CATEGORIES = [
  {
    title: 'Getting started',
    questions: [
      {
        q: 'What does a website cost?',
        a: 'It depends on the project. You pay one fee to build the site, before the work begins, and a monthly that covers hosting and everything after launch. Booking, ordering, a shop, the tools behind them, the ad tracking, and the monitoring are all built as part of the site, so the price depends on how big the whole project is. Send me a line about the business and you get both figures in writing before any work starts. Asking is free.',
      },
      {
        q: 'Who do you build websites for?',
        a: 'Small businesses around Baytown and Houston. Live right now: a barber shop, a print shop, a barge fleeting yard on the bay, an industrial scale repair shop, a real estate agent, and a youth football camp. If you serve a local area and most of your work comes from people near you, you are the kind of client I work with.',
      },
      {
        q: 'How long does a build take?',
        a: 'Most sites are live in two to four weeks. You tell me about the business, I build the site, you tell me what’s wrong, and I fix it and put it online. What usually moves that date is photos and content coming back slowly, so have those ready if you can.',
      },
      {
        q: 'What do you need from me to get started?',
        a: 'Your logo if you have one, whatever photos of the work you already have, and half an hour on the phone. I write the copy and design the site. If nothing is ready, I’ll put the content together as I go.',
      },
      {
        q: 'Can you redesign an existing site?',
        a: 'Yes. I look at what you have, work out which pages are costing you calls, and rebuild it. I rethink the layout, the order of the pages, and the words as well as the colors.',
      },
    ],
  },
  {
    title: 'How I work',
    questions: [
      {
        q: 'What does ongoing care include?',
        a: 'Hosting, daily backups, security and software updates, changes whenever you need them, and organic search work every month. If the site throws an error in a visitor’s browser, I hear about it as it happens, so nobody has to call and tell me.',
      },
      {
        q: 'How is this different from working with an agency?',
        a: 'You text me, and I make the change. You don’t go through an account manager or a ticket queue, and a year after launch you’re still texting the same number.',
      },
      {
        q: 'Do you use WordPress, Wix, or Squarespace?',
        a: `No. I write every site from scratch, so there’s no theme to update and no plugin to break it at midnight. Across the client sites already live, Google’s PageSpeed test averages ${PORTFOLIO_AVERAGES.mobile} on mobile and ${PORTFOLIO_AVERAGES.desktop} on desktop.`,
      },
      {
        q: 'Can you build more than a basic website?',
        a: 'Yes. I build booking, customer accounts, ordering, quote forms, and small back-office screens to fit how the shop already runs, and they talk to the software you already pay for.',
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
        a: 'On some sites, yes. They come with a simple editor for text and photos. On the rest, you text me the change and it goes live the same day, free. Either way, you don’t wait in a queue to fix a price.',
      },
      {
        q: 'What if I need changes after launch?',
        a: 'Text, photo, and page changes are part of the monthly. A new feature, like a booking system or a whole new section, gets a price before any work starts, so you never get billed for something you didn’t agree to.',
      },
      {
        q: 'Do you only work with businesses in the Houston area?',
        a: 'No. I’m based in Baytown and most clients are around Houston and the bay, but the whole project works fine by phone, text, and email. If you’re close enough for me to come look at the shop, that’s a bonus.',
      },
      {
        q: 'Can I stop the monthly?',
        a: 'Yes, any time. You don’t sign an annual term, and there’s no notice period or cancellation fee. The monthly is what keeps the site hosted, backed up and watched, so it’s part of the cost of having the site. When you stop, the site stays online to the end of the period you’ve paid for and comes offline after that. If the monthly ever changes, I’ll tell you in writing well before I charge it. Your domain is yours to move anywhere, and the content you gave me is yours to take.',
      },
    ],
  },
]

const ALL = FAQ_CATEGORIES.flatMap(category => category.questions)

/** Words offered under the box. Each is in at least one answer. */
const TRIES = ['Cost', 'How Long', 'Photos', 'Domain', 'WordPress', 'Monthly']

const wordsOf = typed => typed.toLowerCase().replaceAll("'", '’').split(/\s+/).filter(Boolean)

const holds = ({ q, a }, words) => {
  const text = `${q} ${a}`.toLowerCase()
  return words.every(word => text.includes(word))
}

const WHO_FOR = 'Who do you build websites for?'

// The sites named in the answer to it.
const NAMED = [
  'faded-barber-shop',
  'impressiva-printing',
  'dylan-jordan-real-estate',
  'dickinson-bayou-fleeting',
  'setx-football',
].map(slug => PORTFOLIO_PROJECTS.find(site => site.slug === slug))

function NamedSites() {
  return (
    <ul className="tu-faq-sites">
      {NAMED.map(project => (
        <li key={project.slug}>
          <Link to={`/portfolio/${project.slug}`}>
            <ClientShot project={project} sizes="(min-width: 900px) 240px, 50vw" />
            <span>{project.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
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
        lead="How long it takes, what it costs, who owns the site, and what happens after launch."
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
            <h2 className="tu-h2">{title}</h2>
            <ul>
              {questions.map(({ q, a }) => (
                <li key={q}>
                  <h3 className="tu-h3">
                    <Marked words={words}>{q}</Marked>
                  </h3>
                  <p>
                    <Marked words={words}>{a}</Marked>
                  </p>
                  {q === WHO_FOR && <NamedSites />}
                </li>
              ))}
            </ul>
          </Band>
        ))}
        {!found && (
          <Band className="tu-faq-group">
            <h2 className="tu-h2">Nothing here says that.</h2>
            <div className="tu-acts mt-8">
              <ActionLink href="#text-me">Ask Me Instead</ActionLink>
              <button type="button" className="tu-act is-text" onClick={() => setTyped('')}>
                Show Every Question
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
