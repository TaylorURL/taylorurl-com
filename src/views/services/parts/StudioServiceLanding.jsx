import { Band } from '@components/site/Band'
import { ClientShot } from '@components/site/ClientShot'
import { Closing } from '@components/site/Closing'
import { MoreLink } from '@components/site/MoreLink'
import { RuledList } from '@components/site/RuledList'
import { OwnerQuote } from '@components/reviews/OwnerQuote'
import { clientSite } from '@utils/portfolio/ClientSiteUtility'
import { reviewFor } from '@utils/reputation/ReviewUtility'
import { placeOf, studyHref, tradeOf } from '@utils/portfolio/WorkUtility'
import './ServiceDetail.css'
import './examples/ServiceExamples.css'
import './examples/ExampleScreens.css'

const rowsOf = items => items.map(({ title, logo, body }) => ({ title, logo, detail: body }))

/** A client whose site has the service on it: what they needed, then their home page. */
function Client({ ground, project, line }) {
  // A capture that goes soft when stretched sits beside the words at the width it was made for.
  const beside = project.widest ? 'is-beside' : ''
  return (
    <Band ground={ground} className={`tu-sd-client ${beside}`.trim()} label={project.name}>
      <div className="tu-sd-client-words">
        <div>
          <h2 className="tu-h2">{project.name}</h2>
          <p>{[tradeOf(project), placeOf(project)].filter(Boolean).join(', ')}</p>
        </div>
        <div>
          <p>{line}</p>
          <MoreLink to={studyHref(project)}>See the Work</MoreLink>
        </div>
      </div>
      <ClientShot project={project} sizes={`min(${project.widest ?? 1240}px, 100vw)`} />
    </Band>
  )
}

/**
 * Everything under the first screen of one of the studio's service pages.
 *
 * @param {object} props
 * @param {{ title: string, body: string }[]} props.covers What the work includes.
 * @param {string} [props.coversTitle]
 * @param {{ id: string, title: string, items?: object[], content?: import('react').ReactNode }[]} [props.sections]
 * @param {{ host: string, line: string }} [props.example] A client site that shows the work.
 * @param {{ q: string, a: import('react').ReactNode }} props.cost The question about money, asked first.
 * @param {{ label: string, value: import('react').ReactNode }[]} props.facts Beside the cost.
 * @param {{ q: string, a: import('react').ReactNode }[]} props.questions The rest of them.
 * @param {object[]} props.related Service pages to point on to.
 * @param {string} props.closing The message the reader would send.
 */
export default function StudioServiceLanding({
  covers,
  coversTitle = 'What you get',
  sections = [],
  example,
  cost,
  facts,
  questions,
  related,
  closing,
}) {
  const project = example && clientSite(example.host)
  const review = project && reviewFor(example.host)
  // The bands alternate, and how many there are differs from one service to the next.
  const before = sections.length + (project ? 1 : 0)
  const groundAt = place => (place % 2 ? 'pale' : 'white')

  return (
    <>
      <Band id="covers" className="tu-sd">
        <h2 className="tu-h2">{coversTitle}</h2>
        <RuledList items={rowsOf(covers)} />
      </Band>

      {sections.map((section, index) => (
        <Band key={section.id} id={section.id} ground={groundAt(index + 1)} className="tu-sd">
          <h2 className="tu-h2">{section.title}</h2>
          {section.content ?? <RuledList items={rowsOf(section.items)} />}
        </Band>
      ))}

      {project && <Client ground={groundAt(before)} project={project} line={example.line} />}
      {review && (
        <Band ground="navy" className="tu-sd-review" label={`What ${review.name} said`}>
          <OwnerQuote review={review} />
        </Band>
      )}

      <Band id="questions" ground={groundAt(before + 1)}>
        <div className="tu-sd-cost">
          <div>
            <h2 className="tu-h2">{cost.q}</h2>
            <p>{cost.a}</p>
          </div>
          <dl>
            {facts.map(fact => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <ul className="tu-sd-asked">
          {questions.map(({ q, a }) => (
            <li key={q}>
              <h3 className="tu-h3">{q}</h3>
              <div>{typeof a === 'string' ? <p>{a}</p> : a}</div>
            </li>
          ))}
        </ul>
      </Band>

      {related.length > 0 && (
        <Band ground={groundAt(before)} className="tu-sd tu-sd-related">
          <h2 className="tu-h2">You can also ask</h2>
          <RuledList
            items={related.map(({ said, name, path }) => ({ title: said, detail: name, to: path }))}
          />
          <MoreLink to="/services">All Services</MoreLink>
        </Band>
      )}

      <Closing text={closing} />
    </>
  )
}
