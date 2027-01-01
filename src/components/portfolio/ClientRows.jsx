import './client-work.css'
import { Link } from 'react-router-dom'
import { ClientShot } from '@components/site/ClientShot'
import { clientFact } from '@utils/portfolio/ClientFactUtility'
import { offerOf } from '@utils/portfolio/ClientOfferUtility'
import { studyHref, whatAndWhere } from '@utils/portfolio/WorkUtility'
import { ClientLinks } from './ClientLinks'

/**
 * Client sites, one to a ruled row: the site, whose it is, what it does, and what a visitor pays or
 * does there.
 *
 * @param {object} props
 * @param {object[]} props.projects Entries from `PORTFOLIO_PROJECTS`.
 * @param {'h2' | 'h3'} [props.as] The names' heading level.
 * @param {boolean} [props.eager] The first picture is in the first screen.
 */
export function ClientRows({ projects, as: Name = 'h3', eager = false }) {
  return (
    <ul className="tu-wk-rows">
      {projects.map((project, index) => {
        const offer = offerOf(project)
        return (
          <li key={project.slug}>
            {/* The name beside it is the same link, so the keyboard stops once. */}
            <Link to={studyHref(project)} className="tu-wk-shot" tabIndex={-1} aria-hidden="true">
              <ClientShot
                project={project}
                eager={eager && index === 0}
                sizes="(min-width: 900px) 360px, 100vw"
              />
            </Link>
            <div className="tu-wk-who">
              <Name className="tu-h3">
                <Link to={studyHref(project)}>{project.name}</Link>
              </Name>
              <p>{whatAndWhere(project)}</p>
            </div>
            {offer && (
              <p className="tu-wk-offer">
                <b>{offer.price}</b> {offer.unit}
              </p>
            )}
            <div className="tu-wk-does">
              <p>{clientFact(project)}</p>
              <ClientLinks project={project} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
