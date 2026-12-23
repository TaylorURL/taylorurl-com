import { Band } from '@components/site/Band'
import Stair from '@components/taylorwebsite/Stair'

export default function StairExample({ title, lead, actions }) {
  return (
    <Band ground="pale" className="tu-opening is-long tw-warm">
      <div className="tw-warm-words">
        <h1>{title}</h1>
        <div className="tu-opening-side">
          <p className="tu-opening-lead">{lead}</p>
          <div className="tu-acts">{actions}</div>
          <p className="tu-sv-tag">The climb is an example. Every new domain takes its own time.</p>
        </div>
      </div>
      <Stair />
    </Band>
  )
}
