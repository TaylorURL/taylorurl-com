import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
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
import { BBB_PROFILE_URL } from '@constants/reputation/BBBConstants'
import { Logo } from '@components/kit/Logo'
import { MarkBBB } from '@components/marks/MarkBBB'
import { MarkFacebook } from '@components/marks/MarkFacebook'
import { MarkInstagram } from '@components/marks/MarkInstagram'
import { BUILT_YEAR } from '@lib/constants/time/BuiltConstants.js'
import { dayIn } from '@lib/utils/time/ZoneUtility.js'
import { PUBLISHES_REVIEWS, SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

/**
 * Icons for `SOCIAL_LINKS` by `brand`. Accounts without an icon are left out.
 */
const SOCIAL_MARKS = { facebook: MarkFacebook, instagram: MarkInstagram }

/**
 * Social account icons on thumb-sized tiles. The name is in the label for screen readers.
 */
function SocialIcons() {
  const accounts = SOCIAL_LINKS.filter(link => link.href && SOCIAL_MARKS[link.brand])
  if (accounts.length === 0) return null
  return (
    <ul className="tu-foot-social" aria-label="Follow along">
      {accounts.map(link => {
        const Mark = SOCIAL_MARKS[link.brand]
        return (
          <li key={link.brand}>
            <a
              href={link.href}
              target="_blank"
              rel="noreferrer"
              aria-label={`${SITE.shortName} on ${link.label}`}
              title={link.label}
            >
              <Mark className="h-[17px] w-[17px]" />
            </a>
          </li>
        )
      })}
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

  const showsBbb = PUBLISHES_REVIEWS && BBB_PROFILE_URL

  return (
    <footer className="tu tu-foot">
      <div className="tu-foot-top">
        <div className="tu-foot-reach">
          <Link to="/" aria-label="Home" className="tu-foot-logo">
            <Logo />
          </Link>
          <p>{SITE.footerBlurb}</p>
          <p className="tu-foot-direct">
            <a href={COMPANY_PHONE_HREF}>{COMPANY_PHONE}</a>
            <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
            <span>{COMPANY_LOCATION}</span>
          </p>
          <SocialIcons />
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
        {showsBbb && (
          <li>
            <a href={BBB_PROFILE_URL} target="_blank" rel="noreferrer">
              <MarkBBB className="h-4 w-4" style={{ color: 'var(--bbb-blue)' }} />
              BBB Accredited
            </a>
          </li>
        )}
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
      </ul>
    </footer>
  )
}
