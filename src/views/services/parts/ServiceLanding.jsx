import { Link } from 'react-router-dom'
import { ActionLink } from '@components/site/ActionLink'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { ClientBand } from '@components/site/ClientBand'
import { ClientShot } from '@components/site/ClientShot'
import { Closing } from '@components/site/Closing'
import { ReviewVerdict } from '@components/reviews/ReviewVerdict'
import { Message } from '@components/site/Message'
import { Question } from '@components/site/Question'
import { RuledList } from '@components/site/RuledList'
import { CLIENT_PROJECTS } from '@constants/portfolio/PortfolioConstants'
import { reviewFor } from '@constants/reputation/ReviewConstants'
import { placeOf, studyHref, tradeOf } from '@utils/portfolio/WorkUtility'
import { IS_SECOND_SITE } from '../../../../lib/constants/site/CurrentSiteConstants.js'
import { clientColors } from '@utils/portfolio/ClientColorUtility'
import ReportExample from './examples/ReportExample'
import './ServiceStyles.css'

/** The answer to a question whose answer is a few headed facts, after a sentence if there is one. */
export function ItemAnswer({ lede, items }) {
  return (
    <>
      {lede && <p>{lede}</p>}
      {items.map(item => (
        <p key={item.title}>
          <b>{item.title}</b> {item.body}
        </p>
      ))}
    </>
  )
}

/** What the work includes, set one of three ways so two service pages do not read alike. */
function Covers({ title, items, look = 'rows', ground }) {
  return (
    <Band ground={ground} id="covers" className={`tu-sv-covers is-${look}`}>
      <Answer as="h2" size="large">
        {title}
      </Answer>
      <ul>
        {items.map(item => (
          <li key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </li>
        ))}
      </ul>
    </Band>
  )
}

/** The subsidiary has no portfolio; IS_SECOND_SITE folds at build time so the list never reaches its bundle. */
function Client({ host, line, shape }) {
  const project = IS_SECOND_SITE ? null : CLIENT_PROJECTS.find(entry => entry.displayUrl === host)
  if (!project) return null
  const review = reviewFor(host)
  const words = (
    <>
      <Answer as="h2">{project.name}</Answer>
      <p>{[tradeOf(project), placeOf(project)].filter(Boolean).join(', ')}</p>
      <p>{line}</p>
      <ActionLink to={studyHref(project)}>See the work</ActionLink>
    </>
  )
  return (
    <>
      {shape ? (
        <section
          className="tu-band tu-sv-client"
          aria-label={project.name}
          style={clientColors(project)}
        >
          <div className="tu-client-words">{words}</div>
          {shape === 'report' ? <ReportExample /> : <ClientShot project={project} shape="phone" />}
        </section>
      ) : (
        <ClientBand project={project} className="tu-sv-shown">
          {words}
        </ClientBand>
      )}
      {review && (
        <Band ground="navy" className="tu-sv-review">
          <figure>
            <Message from="me" as="blockquote" size="large">
              {review.quote}
            </Message>
            <figcaption>
              <span>
                <b>{review.name}</b>, {review.business}
              </span>
              <ReviewVerdict review={review} />
            </figcaption>
          </figure>
        </Band>
      )}
    </>
  )
}

/**
 * Everything under a service page's first screen.
 *
 * @param {object} props
 * @param {{ title: string, body: string }[]} props.covers What the work includes.
 * @param {string} [props.coversTitle]
 * @param {'rows' | 'lead' | 'pairs'} [props.look] How that list is set.
 * @param {'white' | 'pale' | 'navy'} [props.ground] The ground it is set on.
 * @param {{ id: string, title: string, items?: object[], content?: import('react').ReactNode }[]} [props.sections]
 * @param {{ host: string, line: string, shape?: 'phone' | 'report' }} [props.example] A client site that shows the work.
 * @param {{ q: string, a: import('react').ReactNode }} props.cost The question about money, asked first.
 * @param {{ label: string, value: string }[]} [props.facts] Beside the cost.
 * @param {{ q: string, a: import('react').ReactNode }[]} props.questions The rest of them.
 * @param {object[]} props.related Service pages to point on to.
 * @param {string} props.closing The message the reader would send.
 */
export default function ServiceLanding({
  covers,
  coversTitle = 'What you get',
  look,
  ground = 'white',
  sections = [],
  example,
  cost,
  facts,
  questions,
  related,
  closing,
}) {
  return (
    <>
      <Covers title={coversTitle} items={covers} look={look} ground={ground} />

      {sections.map(section => (
        <Band
          key={section.id}
          id={section.id}
          ground={ground === 'pale' ? 'white' : 'pale'}
          className="tu-sv-section"
        >
          <Answer as="h2" size="large">
            {section.title}
          </Answer>
          {section.content ?? (
            <RuledList
              size="large"
              items={section.items.map(({ title, logo, body }) => ({ title, logo, detail: body }))}
            />
          )}
        </Band>
      ))}

      {example && <Client {...example} />}

      <Band id="questions">
        <Question>{cost.q}</Question>
        <div className="tu-sv-cost">
          <p>{cost.a}</p>
          {facts && (
            <dl>
              {facts.map(fact => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <ul className="tu-sv-asked">
          {questions.map(({ q, a }) => (
            <li key={q}>
              <details>
                <summary>{q}</summary>
                <div>{typeof a === 'string' ? <p>{a}</p> : a}</div>
              </details>
            </li>
          ))}
        </ul>
      </Band>

      {related.length > 0 && (
        <Band ground="pale" className="tu-sv-related">
          <h2>You can also ask</h2>
          <ul>
            {related.map(page => (
              <li key={page.slug}>
                <Link to={page.path} className="tu-msg is-you">
                  {page.said && <span>{page.said}</span>}
                  {page.said ? <small>{page.name}</small> : page.name}
                </Link>
              </li>
            ))}
          </ul>
          <ActionLink to="/services" kind="text">
            All Services
          </ActionLink>
        </Band>
      )}

      <Closing text={closing} />
    </>
  )
}
