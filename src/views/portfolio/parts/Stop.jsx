import { Link } from 'react-router-dom'
import { ActionLink } from '@components/site/ActionLink'
import { studyHref } from '@utils/portfolio/WorkUtility'
import { SitePicture } from './SitePicture'
import { whatAndWhere, worldOf } from '@constants/portfolio/WalkConstants'

const WIDTHS = { wide: '100vw', tall: '430px', left: '68vw', right: '68vw' }

function LiveLink({ project }) {
  return (
    <ActionLink kind="text" href={project.url} target="_blank" rel="noopener noreferrer">
      {project.displayUrl}
    </ActionLink>
  )
}

/** One client on the walk, across the whole window. `children` go above it, on the same ground. */
export function Stop({ project, shape, phone, line, eager = false, children }) {
  return (
    <section className={`tu-band tu-stop is-${shape} on-phone-${phone}`} style={worldOf(project)}>
      {children}
      <h2>
        <Link to={studyHref(project)}>{project.name}</Link>
      </h2>
      <p className="tu-stop-where">{whatAndWhere(project)}</p>
      <SitePicture
        project={project}
        wide={shape === 'tall' ? 'phone' : 'desktop'}
        eager={eager}
        sizes={WIDTHS[shape]}
      />
      <div className="tu-stop-more">
        {line && <p>{line}</p>}
        <div className="tu-acts">
          <ActionLink to={studyHref(project)}>
            How it was built<span className="sr-only">: {project.name}</span>
          </ActionLink>
          <LiveLink project={project} />
        </div>
      </div>
    </section>
  )
}

/** One row of the wall. */
export function WallRow({ stops }) {
  return (
    <div
      className="tu-wall-row"
      style={{ '--cuts': stops.map(stop => `minmax(0, ${stop.cut}fr)`).join(' ') }}
    >
      {stops.map(({ project, cut, small, line }) => (
        <section
          key={project.slug}
          className="tu-tile-client"
          style={{ ...worldOf(project), '--cut': cut }}
        >
          <SitePicture
            project={project}
            wide={cut < 1 ? 'phone' : 'desktop'}
            small={small}
            sizes="58vw"
          />
          <div className="tu-tile-words">
            <h2>
              <Link to={studyHref(project)}>{project.name}</Link>
            </h2>
            <p className="tu-stop-where">{whatAndWhere(project)}</p>
            <p className="tu-tile-line">{line}</p>
            <LiveLink project={project} />
          </div>
        </section>
      ))}
    </div>
  )
}
