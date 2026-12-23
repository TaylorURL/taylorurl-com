import './client-example.css'
import { Link } from 'react-router-dom'
import { ActionLink } from '@components/site/ActionLink'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { ClientBand } from '@components/site/ClientBand'
import { ClientShot } from '@components/site/ClientShot'
import { clientFact } from '@constants/portfolio/ClientFactConstants'
import { detailOf, studyHref } from '@utils/portfolio/WorkUtility'

/**
 * One client's site across the page in its own colours, as a town or trade page's proof. `named` says
 * whose it is, for a `body` that doesn't.
 */
export function ClientExample({ project, title, body, named = false }) {
  return (
    <ClientBand project={project} className="tu-proof">
      <Answer as="h2">{title}</Answer>
      <p>{body}</p>
      {named && (
        <p>
          <b>{project.name}.</b> {clientFact(project)}
        </p>
      )}
      <div className="tu-acts">
        <ActionLink to={studyHref(project)}>See how it was built</ActionLink>
        <ActionLink href={project.url} kind="text">
          {project.displayUrl}
        </ActionLink>
      </div>
    </ClientBand>
  )
}

/**
 * More client sites, one to a row, then the `named` ones as links by name. `visit` adds a link to each
 * row's live site.
 */
export function ClientRows({ title, projects, named = [], visit = false }) {
  return (
    <Band className="tu-more">
      <h2>{title}</h2>
      <ul>
        {projects.map(project => (
          <li key={project.slug}>
            <Link to={studyHref(project)}>
              <ClientShot project={project} sizes="(min-width: 900px) 42vw, 100vw" />
              <span>
                <b>{project.name}</b>
                <small>{detailOf(project)}</small>
              </span>
              <span>{clientFact(project)}</span>
            </Link>
            {visit && (
              <ActionLink href={project.url} kind="text">
                {project.displayUrl}
              </ActionLink>
            )}
          </li>
        ))}
      </ul>
      {named.length > 0 && (
        <ul className="tu-more-named">
          {named.map(project => (
            <li key={project.slug}>
              <Link to={studyHref(project)}>{project.name}</Link>
            </li>
          ))}
        </ul>
      )}
    </Band>
  )
}
