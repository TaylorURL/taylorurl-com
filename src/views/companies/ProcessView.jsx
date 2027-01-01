import { ActionLink } from '@components/site/ActionLink'
import { Band } from '@components/site/Band'
import { CheckList } from '@components/site/CheckList'
import { Closing } from '@components/site/Closing'
import { Opening } from '@components/site/Opening'
import { PhoneLink } from '@components/site/PhoneLink'
import SEO from '@components/seo/SEO'
import { START_LINK } from '@constants/navigation/NavigationConstants'
import { PROCESS_TIMELINE } from '@constants/pages/HomeConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import './Process.css'

// Same order as the shared timeline, which holds each step's name and dates. `from` is the first
// day of the four weeks and `days` the length, both as those dates say.
const PARTS = [
  {
    from: 1,
    days: 1,
    you: 'Tell me what the business does and which customers you want more of.',
    me: 'I’ll tell you straight whether I’m the right fit.',
  },
  {
    from: 2,
    days: 2,
    you: 'Read it. Nothing starts until you’re happy with the price and the plan.',
    me: 'I put the plan in writing: what gets built, what it costs, and the date it goes live.',
  },
  {
    from: 4,
    days: 4,
    you: 'See the site before it gets built, as real pages with your own photos in them.',
    me: 'I keep changing it until it looks like your business.',
  },
  {
    from: 8,
    days: 14,
    you: 'Watch it go up on a preview link, so you’ve seen the finished site before it goes live.',
    me: 'I build the site from scratch and send the link as it goes.',
  },
  {
    from: 15,
    days: 14,
    you: 'Click through every page, list what is off, and say go.',
    me: 'I fix all of it, then put the site live the day you say go.',
  },
  {
    you: 'Text me new hours, a new photo, a new page.',
    me: 'I handle it. Hosting, backups, monitoring and changes stay with me.',
  },
]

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
        title="Two to four weeks."
        lead="It’s six steps from the first call to launch, and I do most of the work. You answer a few questions and say yes when it looks right."
        actions={
          <>
            <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
            <PhoneLink place="intro" />
          </>
        }
      />

      <Band className="tu-steps">
        <ol>
          {STEPS.map(({ title, duration, from, days, you, me }) => (
            <li key={title}>
              <div>
                <h2 className="tu-h3">{title}</h2>
                <p className="tu-steps-when">{duration.replace('-', '–')}</p>
                {days && (
                  <span
                    className="tu-steps-bar"
                    style={{ '--from': from - 1, '--days': days }}
                    aria-hidden="true"
                  />
                )}
              </div>
              <dl>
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
      </Band>

      <Band ground="pale" className="tu-bring">
        <div>
          <h2 className="tu-h2">What to send me</h2>
          <p>
            Send what you have. When the date moves, it’s usually because we’re waiting on photos.
          </p>
        </div>
        <CheckList items={WHAT_YOU_BRING} />
      </Band>

      <Closing text="Hi Trenton. I need a website. When could you start?" />
    </>
  )
}
