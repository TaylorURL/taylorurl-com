import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  COMPANY_LOCATION,
  COMPANY_PHONE,
  COMPANY_PHONE_HREF,
  FOOTER_COLUMNS,
  LEGAL_LINKS,
  SOCIAL_LINKS,
  SUPPORT_EMAIL,
} from '@constants/navigation/NavigationConstants'
import { HAS_ACCOUNTS } from '@constants/routes/RouteConstants'
import {
  BBB_PROFILE_URL,
  BBB_SEAL_HEIGHT,
  BBB_SEAL_SRC,
  BBB_SEAL_WIDTH,
} from '@constants/reputation/BBBConstants'
import { bbbAccredited } from '@utils/reputation/BBBUtility'
import { GOOGLE_PROFILE_URL } from '@constants/reputation/GoogleConstants'
import { TRUSTPILOT_PROFILE_URL } from '@constants/reputation/TrustpilotConstants'
import { OPEN_SEARCH } from '@constants/navigation/SearchEventConstants'
import { Logo } from '@components/kit/Logo'
import { BrandLogo } from '@components/marks/BrandLogo'
import { NavSearchEntry } from '@components/navigation/NavSearchEntry'
import { BUILT_YEAR } from '@lib/constants/time/BuiltConstants.js'
import { dayIn } from '@lib/utils/time/ZoneUtility.js'
import {
  IS_SECOND_SITE,
  PUBLISHES_REVIEWS,
  SITE,
} from '../../../lib/constants/site/CurrentSiteConstants.js'

const PROFILES = [
  ...SOCIAL_LINKS,
  ...(PUBLISHES_REVIEWS
    ? [
        { brand: 'google', label: 'Google', href: GOOGLE_PROFILE_URL },
        { brand: 'trustpilot', label: 'Trustpilot', href: TRUSTPILOT_PROFILE_URL },
      ]
    : []),
].filter(link => link.href)

/**
 * The logos of the places the business has a profile, on thumb-sized tiles. The name is in the label
 * for screen readers.
 */
function SocialIcons() {
  if (PROFILES.length === 0) return null
  return (
    <ul className="tu-foot-social" aria-label="Follow along">
      {PROFILES.map(link => (
        <li key={link.brand}>
          <a
            href={link.href}
            target="_blank"
            rel="noreferrer"
            aria-label={`${SITE.shortName} on ${link.label}`}
            title={link.label}
          >
            <BrandLogo name={link.brand} />
          </a>
        </li>
      ))}
    </ul>
  )
}

/**
 * The page footer: how to reach the studio, then every page, then the legal line. It lists every
 * page; the top bar only lists the main ones.
 */
export default function Footer() {
  // Starts with the build-time year so hydration matches (`@lib/constants/time/BuiltConstants.js`),
  // then switches to the clock so a tab left open over New Year updates.
  const [year, setYear] = useState(BUILT_YEAR)
  useEffect(() => setYear(Number(dayIn().slice(0, 4))), [])

  // The home page shows the seal beside its reviews.
  const { pathname } = useLocation()
  const showsBbb = PUBLISHES_REVIEWS && bbbAccredited() && pathname !== '/'

  return (
    <footer className="tu tu-foot">
      <div className="tu-foot-top">
        <div className="tu-foot-reach">
          <Link to="/" aria-label="Home" className="tu-foot-logo">
            <Logo />
          </Link>
          <p>{SITE.footerBlurb}</p>
          <p className="tu-foot-direct">
            {/* On taylorurl.com the bar and the end of every page already carry the number. */}
            {IS_SECOND_SITE && <a href={COMPANY_PHONE_HREF}>{COMPANY_PHONE}</a>}
            <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
            <span>{COMPANY_LOCATION}</span>
          </p>
          <SocialIcons />
          {showsBbb && (
            <a className="tu-foot-seal" href={BBB_PROFILE_URL} target="_blank" rel="noreferrer">
              <img
                src={BBB_SEAL_SRC}
                width={BBB_SEAL_WIDTH}
                height={BBB_SEAL_HEIGHT}
                alt="BBB Accredited Business"
                loading="lazy"
                decoding="async"
              />
            </a>
          )}
        </div>
        <nav aria-label="Every page" className="tu-foot-pages">
          {FOOTER_COLUMNS.map(column => (
            <div key={column.head}>
              <p>{column.head}</p>
              <ul>
                {column.items.map(item => (
                  <li key={item.to}>
                    <Link to={item.to}>{item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <ul className="tu-foot-legal">
        <li>
          {year} © {SITE.brandName}
        </li>
        {LEGAL_LINKS.map(link => (
          <li key={link.to}>
            <Link to={link.to}>{link.label}</Link>
          </li>
        ))}
        {HAS_ACCOUNTS && (
          <li>
            <Link to="/login">Client Sign In</Link>
          </li>
        )}
        {!IS_SECOND_SITE && (
          <li>
            <NavSearchEntry
              className="tu-foot-search"
              labelClass=""
              markClass="h-4 w-4"
              onOpen={() => window.dispatchEvent(new Event(OPEN_SEARCH))}
            />
          </li>
        )}
      </ul>
    </footer>
  )
}
