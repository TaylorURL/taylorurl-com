import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { ClientShot } from '@components/site/ClientShot'
import { Opening } from '@components/site/Opening'
import { clientSite } from '@utils/portfolio/ClientSiteUtility'
import { placeOf, studyHref } from '@utils/portfolio/WorkUtility'

const PICKS = [
  { host: 'impressivaprinting.com', label: 'A print shop' },
  { host: 'southeastarbor.com', label: 'A tree service' },
  { host: 'setxfootball.org', label: 'A football camp' },
  { host: 'djrxexcellence.com', label: 'A real estate agent' },
]

/** Four clients' sites, one at a time. */
export default function TradesExample({ title, lead, actions }) {
  const [host, setHost] = useState(PICKS[0].host)
  const project = clientSite(host)
  return (
    <Opening title={title} lead={lead} actions={actions}>
      <div className="tu-ex">
        <div className="tu-ex-tabs is-four" role="group" aria-label="Pick a client’s site">
          {PICKS.map(pick => (
            <button
              key={pick.host}
              type="button"
              aria-pressed={pick.host === host}
              onClick={() => setHost(pick.host)}
            >
              {pick.label}
            </button>
          ))}
        </div>
        <Link to={studyHref(project)} className="tu-ex-client">
          <ClientShot key={host} project={project} eager sizes="min(1240px, 100vw)" />
          <span>
            <span>
              <b>{project.name}</b>, {placeOf(project)}
            </span>
            <span className="tu-more">
              See the Work
              <ArrowRight strokeWidth={2} aria-hidden="true" />
            </span>
          </span>
        </Link>
      </div>
    </Opening>
  )
}
