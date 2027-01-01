import { ArrowUpRight } from 'lucide-react'
import { MoreLink } from '@components/site/MoreLink'
import { studyHref } from '@utils/portfolio/WorkUtility'

/** The two ways on from a client: how the site was built, and the site itself. */
export function ClientLinks({ project }) {
  return (
    <div className="tu-wk-links">
      <MoreLink to={studyHref(project)}>
        How It Was Built<span className="sr-only">: {project.name}</span>
      </MoreLink>
      <a href={project.url} target="_blank" rel="noopener noreferrer" className="tu-wk-live">
        <span className="tu-wk-address">{project.displayUrl}</span>
        <span className="tu-wk-visit">Visit Site</span>
        <ArrowUpRight strokeWidth={2} aria-hidden="true" />
      </a>
    </div>
  )
}
