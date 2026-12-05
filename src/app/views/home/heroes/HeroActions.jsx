import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

/**
 * The hero's two actions. Every concept mounts this one component, so a
 * project brief and a services page are named the same way whichever hero
 * ends up shipping, and the pair can only be restyled in one place.
 *
 * Both take the site's own button set, and the quieter of the two reads its
 * surface and its ink off the ground it stands on, so neither has to be told
 * which of the two grounds the hero showing it chose.
 */
export default function HeroActions() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link to="/start" className="btn btn-primary group">
        Start a Project
        <ArrowUpRight
          className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
      <Link to="/services" className="btn btn-secondary">
        See What’s Included
      </Link>
    </div>
  )
}
