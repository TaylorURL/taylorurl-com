import { Link } from 'react-router-dom'
import { ActionLink } from '@components/site/ActionLink'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { Question } from '@components/site/Question'
import './ServiceStyles.css'

/**
 * Everything under the first screen of one of the second site's service pages. The studio's is
 * `StudioServiceLanding`.
 *
 * @param {object} props
 * @param {{ title: string, body: string }[]} props.covers What the work includes.
 * @param {{ q: string, a: string }} props.cost The question about money, asked first.
 * @param {{ label: string, value: string }[]} props.facts Beside the cost.
 * @param {{ q: string, a: string }[]} props.questions The rest of them.
 * @param {object[]} props.related Service pages to point on to.
 * @param {string} props.closing The message the reader would send.
 */
export default function ServiceLanding({ covers, cost, facts, questions, related, closing }) {
  return (
    <>
      <Band id="covers" className="tu-sv-covers">
        <Answer as="h2" size="large">
          What you get
        </Answer>
        <ul>
          {covers.map(item => (
            <li key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </li>
          ))}
        </ul>
      </Band>

      <Band id="questions">
        <Question>{cost.q}</Question>
        <div className="tu-sv-cost">
          <p>{cost.a}</p>
          <dl>
            {facts.map(fact => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <ul className="tu-sv-asked">
          {questions.map(({ q, a }) => (
            <li key={q}>
              <details>
                <summary>{q}</summary>
                <div>
                  <p>{a}</p>
                </div>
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
                  {page.name}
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
