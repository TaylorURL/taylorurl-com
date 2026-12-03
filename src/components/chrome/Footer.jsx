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
import { TYPE } from '@constants/kit/KitStyleConstants'
import { BUILT_YEAR } from '@lib/constants/time/BuiltConstants.js'
import { dayIn } from '@lib/utils/time/ZoneUtility.js'
import { PUBLISHES_REVIEWS, SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

// Footer link sizes: 16/22 on a phone, 18/25 on wide screens.
const ITEM = 'wa-foot-link text-[16px] leading-[22px] text-ink lg:text-[18px] lg:leading-[25px]'
const BASE = 'text-[12px] text-ink transition-colors hover:text-[color:var(--blue-hi)]'

/**
 * Icons for `SOCIAL_LINKS` by `brand`. Accounts without an icon are left out.
 */
const SOCIAL_MARKS = { facebook: MarkFacebook, instagram: MarkInstagram }

/**
 * Social account icons on thumb-sized round tiles, taking each network's color on hover through
 * `data-mark`. The name is in the label for screen readers.
 */
function SocialIcons({ className = '' }) {
  const accounts = SOCIAL_LINKS.filter(link => link.href && SOCIAL_MARKS[link.brand])
  if (accounts.length === 0) return null
  return (
    <ul className={`flex gap-3 ${className}`.trim()} aria-label="Follow along">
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
              className="wa-social"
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
 * The page footer: wordmark, every page in four columns, then the year, legal links, social icons
 * and phone number. It lists every page; the top bar only lists the main ones.
 */
export default function Footer() {
  // Starts with the build-time year so hydration matches (`@lib/constants/time/BuiltConstants.js`),
  // then switches to the clock so a tab left open over New Year updates.
  const [year, setYear] = useState(BUILT_YEAR)
  useEffect(() => setYear(Number(dayIn().slice(0, 4))), [])

  const showsBbb = PUBLISHES_REVIEWS && BBB_PROFILE_URL

  return (
    <footer data-wa-footer>
      <div className="mx-auto w-full max-w-[1128px] px-6 pb-11 pt-14 lg:pt-[96px]">
        <div className="grid gap-14 lg:grid-cols-[277px_minmax(0,1fr)] lg:gap-0">
          <div className="max-w-[240px]">
            <Link to="/" aria-label="Home" className="inline-block rounded-md">
              <Logo />
            </Link>
            <p className={`${TYPE.small} mt-6`}>{SITE.footerBlurb}</p>
            <ul className="mt-6 space-y-2 text-[15px]">
              <li>
                <a
                  href={COMPANY_PHONE_HREF}
                  className="font-medium text-ink hover:text-[color:var(--blue-hi)]"
                >
                  {COMPANY_PHONE}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="text-ink-soft hover:text-[color:var(--blue-hi)]"
                >
                  {SUPPORT_EMAIL}
                </a>
              </li>
              <li className="text-ink-mute">{COMPANY_LOCATION}</li>
            </ul>
          </div>

          <nav
            aria-label="Every page"
            className="grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-4 lg:gap-x-8"
          >
            {FOOTER_COLUMNS.map(column => (
              <div key={column.head}>
                <p className="text-[12px] text-ink-mute">{column.head}</p>
                <ul className="mt-[34px] space-y-4 lg:space-y-[18px]">
                  {column.items.map(item => (
                    <li key={item.to}>
                      <Link to={item.to} className={ITEM}>
                        <span className="wa-u">{item.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-16 flex flex-col gap-8 border-t border-white/[0.14] pt-8 lg:mt-[72px] lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-10">
            <p className="text-[12px] text-ink">
              {year} © {SITE.brandName}
            </p>
            <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 leading-[1.5]">
              {showsBbb && (
                <li>
                  <a
                    href={BBB_PROFILE_URL}
                    target="_blank"
                    rel="noreferrer"
                    className={`${BASE} inline-flex items-center gap-1.5`}
                  >
                    <MarkBBB className="h-3.5 w-3.5" style={{ color: 'var(--bbb-blue)' }} />
                    BBB Accredited
                  </a>
                </li>
              )}
              {LEGAL_LINKS.map(link => (
                <li key={link.to}>
                  <Link to={link.to} className={BASE}>
                    {link.label}
                  </Link>
                </li>
              ))}
              {HAS_ACCOUNTS && (
                <li>
                  <Link to="/login" className={BASE}>
                    Client Sign In
                  </Link>
                </li>
              )}
            </ul>
          </div>
          <div className="flex items-center gap-6">
            <SocialIcons />
            <a
              href={COMPANY_PHONE_HREF}
              className="text-[15px] font-medium text-ink hover:text-[color:var(--blue-hi)]"
            >
              {COMPANY_PHONE}
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
