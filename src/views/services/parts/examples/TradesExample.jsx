import { useState } from 'react'
import { Link } from 'react-router-dom'
import { clientSite } from '@utils/portfolio/ClientSiteUtility'
import { ClientShot } from '@components/site/ClientShot'
import { placeOf, studyHref } from '@utils/portfolio/WorkUtility'
import { clientColors } from '@utils/portfolio/ClientColorUtility'

const PICKS = [
  { host: 'impressivaprinting.com', label: 'A print shop' },
  { host: 'southeastarbor.com', label: 'A tree service' },
  { host: 'setxfootball.org', label: 'A football camp' },
  { host: 'djrxexcellence.com', label: 'A real estate agent' },
]

/** The first screen in the colors of whichever client's site is picked. */
export default function TradesExample({ title, lead, actions }) {
  const [host, setHost] = useState(PICKS[0].host)
  const project = clientSite(host)
  return (
    <section className="tu-band tu-opening tu-sv-trades" style={clientColors(project)}>
      <div className="tu-sv-trades-words">
        <h1>{title}</h1>
        <p className="tu-opening-lead">{lead}</p>
        <div className="tu-acts">{actions}</div>
      </div>
      <div className="tu-sv-trades-picks" role="group" aria-label="Pick a client’s site">
        {PICKS.map(pick => (
          <button
            key={pick.host}
            type="button"
            className={pick.host === host ? 'is-on' : undefined}
            aria-pressed={pick.host === host}
            onClick={() => setHost(pick.host)}
          >
            {pick.label}
          </button>
        ))}
      </div>
      <Link to={studyHref(project)} className="tu-sv-trades-shot">
        <ClientShot key={host} project={project} sizes="(min-width: 1000px) 64vw, 134vw" />
        <span>
          <b>{project.name}</b> {placeOf(project)}
        </span>
      </Link>
    </section>
  )
}
