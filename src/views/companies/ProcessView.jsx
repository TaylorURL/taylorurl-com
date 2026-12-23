import { ActionLink } from '@components/site/ActionLink'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { CallLink } from '@components/site/CallLink'
import { Closing } from '@components/site/Closing'
import { Opening } from '@components/site/Opening'
import SEO from '@components/seo/SEO'
import { START_LINK } from '@constants/navigation/NavigationConstants'
import { PROCESS_TIMELINE } from '@constants/pages/HomeConstants'
import { breadcrumbSchema } from '@constants/seo/SEOConstants'
import './Process.css'

// Same order as the shared timeline, which holds each step's name and dates. `from` is the first
// day and `days` the length, both as those dates say; `text` is the column the words start in.
const PARTS = [
  {
    from: 1,
    days: 1,
    text: 1,
    you: 'Tell me what the business does and which customers you want more of.',
    me: 'I tell you straight whether I am the right fit.',
  },
  {
    from: 2,
    days: 2,
    text: 2,
    you: 'Read it. Nothing starts until the price and the plan both sit right with you.',
    me: 'I put the plan in writing: what gets built, what it costs, and the date it goes live.',
  },
  {
    from: 4,
    days: 4,
    text: 4,
    you: 'See the site before it gets built, as real pages with your own photos in them.',
    me: 'I keep changing it until it looks like your business.',
  },
  {
    from: 8,
    days: 14,
    text: 8,
    you: 'Watch it go up on a preview link, so the finished site is one you have already seen.',
    me: 'I build the site from scratch and send the link as it goes.',
  },
  {
    from: 15,
    days: 14,
    text: 15,
    you: 'Click through every page, list what is off, and say go.',
    me: 'I fix all of it, then put the site live the day you say go.',
  },
  {
    from: 29,
    text: 15,
    you: 'Text me new hours, a new photo, a new page.',
    me: 'I handle it. Hosting, backups, monitoring and changes stay with me.',
  },
]
const LAUNCH = 4

const STEPS = PROCESS_TIMELINE.map((step, index) => ({ ...step, ...PARTS[index] }))

const WHAT_YOU_BRING = [
  'Your logo (any file type)',
  'What each page needs to cover',
  'Photos of your work or your shop',
  'Brand colors, if you have any',
  'Your web address, or help picking one',
]

export default function ProcessView() {
  return (
    <>
      <SEO
        title="How I Build Your Website in Baytown, TX"
        description="How I build websites for Baytown and Houston-area small businesses: a reply within the hour, a written plan and price, and a live site in two to four weeks."
        path="/process"
        schema={breadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Process', path: '/process' },
        ])}
      />

      <Opening
        ground="white"
        className="tu-process"
        title="Two to four weeks."
        lead="Six steps from the first call to launch, and most of the work is mine. Your part is a few answers and a yes when it looks right."
        actions={
          <>
            <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
            <CallLink place="intro" />
          </>
        }
      >
        <p className="tu-process-key">One square is one day. The yellow one is launch day.</p>
        <div className="tu-process-weeks" aria-hidden="true">
          <span>Week 1</span>
          <span>Week 2</span>
          <span>Week 3</span>
          <span>Week 4</span>
          <span>After</span>
        </div>
        <ol className="tu-process-steps">
          {STEPS.map(({ title, duration, from, days, text, you, me }, index) => (
            <li key={title} style={{ '--from': from, '--days': days ?? 2, '--text': text }}>
              <span
                className={`tu-process-bar ${days ? '' : 'is-open'} ${index === LAUNCH ? 'is-live' : ''}`.trim()}
              />
              <div className="tu-process-name">
                <h2>{title}</h2>
                <p className="tu-process-when">{duration.replace('-', '–')}</p>
              </div>
              <dl className="tu-process-parts">
                <div>
                  <dt>You</dt>
                  <dd>{you}</dd>
                </div>
                <div>
                  <dt>Me</dt>
                  <dd>{me}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ol>
      </Opening>

      <Band ground="pale" className="tu-process-bring">
        <Answer as="h2">What to send me</Answer>
        <ul>
          {WHAT_YOU_BRING.map(item => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Band>

      <Closing text="Hi Trenton. I need a website. When could you start?" />
    </>
  )
}
