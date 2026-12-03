import { Link } from 'react-router-dom'
import { ArrowUpRight, Phone } from 'lucide-react'
import {
  COMPANY_PHONE,
  COMPANY_PHONE_HREF,
  START_LINK,
} from '@constants/navigation/NavigationConstants'

// The first button uses START_LINK because the second site has no /start route.
// The phone number shows only on phones, where tapping it places the call.
export default function HeroActions() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link to={START_LINK.to} className="btn btn-primary group">
        {START_LINK.label}
        <ArrowUpRight
          className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
      <a href={COMPANY_PHONE_HREF} className="btn btn-secondary sm:hidden">
        <Phone className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        <span>{COMPANY_PHONE}</span>
      </a>
      <Link to="/services" className="btn btn-secondary">
        See What’s Included
      </Link>
    </div>
  )
}
