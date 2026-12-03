import { Link } from 'react-router-dom'
import { CARD, TYPE } from '../../constants/kit/KitStyleConstants'
import { SiteShot } from './SiteShot'

/** One client site as a card: the screenshot, the name, and what and where. */
export function WorkCard({ project, to, detail, eager = false }) {
  const body = (
    <>
      <SiteShot project={project} eager={eager} />
      <span className="block px-7 pb-7 pt-6">
        <span className="block text-[20px] font-normal leading-snug tracking-[-0.015em] text-ink">
          {project.name}
        </span>
        {detail && <span className={`${TYPE.small} mt-0.5 block`}>{detail}</span>}
      </span>
    </>
  )
  const style = `${CARD} block overflow-hidden`
  return to ? (
    <Link to={to} className={style}>
      {body}
    </Link>
  ) : (
    <div className={style}>{body}</div>
  )
}
