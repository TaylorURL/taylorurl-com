import './client-work.css'
import { Link } from 'react-router-dom'
import { ClientShot } from '@components/site/ClientShot'
import { clientFact } from '@utils/portfolio/ClientFactUtility'
import { studyHref, whatAndWhere } from '@utils/portfolio/WorkUtility'
import { ClientLinks } from './ClientLinks'

/**
 * One client's site, large, beside what a town or trade page says about it. `named` adds whose it is
 * and what it does, for a `body` that doesn't.
 */
export function ClientExample({ project, title, body, named = false }) {
  return (
    <div className="tu-wk-example">
      <Link to={studyHref(project)} className="tu-wk-shot" tabIndex={-1} aria-hidden="true">
        <ClientShot project={project} sizes="(min-width: 900px) 700px, 100vw" />
      </Link>
      <div>
        <h2 className="tu-h2">{title}</h2>
        <p>{body}</p>
        {named && (
          <>
            <h3 className="tu-h3">{project.name}</h3>
            <p>{whatAndWhere(project)}</p>
            <p>{clientFact(project)}</p>
          </>
        )}
        <ClientLinks project={project} />
      </div>
    </div>
  )
}
