import Stair from '@components/taylorwebsite/Stair'
import Systems from '@components/taylorwebsite/Systems'
import Trail from '@components/taylorwebsite/Trail'

const STILLS = {
  'software-engineering': <Systems still />,
  'tracking-repair': (
    <span className="tw-panel tu-on-navy">
      <Trail still />
    </span>
  ),
  outbound: <Stair still />,
}

/** A small picture of a service on taylor.website. */
export default function ServiceStill({ slug }) {
  return (
    <span className="tu-sv-still" aria-hidden="true">
      {STILLS[slug]}
    </span>
  )
}
