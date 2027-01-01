import { clientSite } from '@utils/portfolio/ClientSiteUtility'
import { BrandLogo } from '@components/marks/BrandLogo'
import { ClientShot } from '@components/site/ClientShot'
import Stair from '@components/taylorwebsite/Stair'
import Systems from '@components/taylorwebsite/Systems'
import Trail from '@components/taylorwebsite/Trail'
import { IS_SECOND_SITE } from '../../../../lib/constants/site/CurrentSiteConstants.js'
import RepairPages from './examples/RepairPages'

const STUDIO = {
  redesign: <RepairPages />,
  'online-tools': (
    <span className="tu-sv-still-list">
      <span>8:00 Brakes</span>
      <span>9:00 Open</span>
      <mark>10:00 Tires, booked online</mark>
      <span>11:00 Alignment</span>
      <span>1:00 Open</span>
    </span>
  ),
  seo: (
    <span className="tu-sv-still-search">
      <span className="tu-brand">
        <BrandLogo name="google" />
        <span>
          tree service in <mark>deer park</mark>
        </span>
      </span>
      <b>Tree Service in Deer Park | Your Tree Service</b>
      <span>Removal, trimming and storm cleanup in Deer Park. Open Mon to Fri, 7 to 5.</span>
    </span>
  ),
  'business-email': (
    <span className="tu-sv-still-mail">
      you@<mark>yourbusiness.com</mark>
    </span>
  ),
  'ad-tracking': (
    <span className="tu-sv-still-list is-lead">
      <span>New lead: called from the page</span>
      <mark className="tu-brand">
        <BrandLogo name="google" tile />
        Came from: Google search ad
      </mark>
      <span>Campaign: Storm cleanup</span>
    </span>
  ),
  care: (
    <span className="tu-sv-still-month">
      {Array.from({ length: 30 }, (_, index) =>
        [3, 10, 21, 26].includes(index) ? <mark key={index} /> : <i key={index} />
      )}
    </span>
  ),
  automation: (
    <span className="tu-sv-still-list">
      <span>
        Accounts: <mark>Your customer</mark>
      </span>
      <span>
        Reminder text: “Hi <mark>Your customer</mark>, see you at 9.”
      </span>
    </span>
  ),
  'ai-integration': (
    <span className="tu-sv-still-list">
      <mark>Needs you: “The leak is back”</mark>
      <span>Reply drafted: “Are you open Saturday?”</span>
    </span>
  ),
  'desktop-apps': (
    <span className="tu-sv-still-list">
      <span>Bay 1: Brake pads, front</span>
      <mark>No internet. Still working.</mark>
    </span>
  ),
  'mobile-apps': (
    <span className="tu-sv-still-app">
      {Array.from({ length: 10 }, (_, index) =>
        index === 9 ? <mark key={index} /> : <i key={index} className={index < 6 ? 'is-in' : ''} />
      )}
      <span>Six visits in. The tenth is free.</span>
    </span>
  ),
}

const SECOND_SITE = {
  'software-engineering': <Systems still />,
  'tracking-repair': (
    <span className="tw-panel tu-on-navy">
      <Trail still />
    </span>
  ),
  outbound: <Stair still />,
}

const STILLS = IS_SECOND_SITE ? SECOND_SITE : STUDIO

/** A small picture of a service: a client's site for a new one, a made-up example for the rest. */
export default function ServiceStill({ slug }) {
  if (slug === 'new-website')
    return (
      <ClientShot
        project={clientSite('southeastarbor.com')}
        sizes="(min-width: 900px) 58vw, 100vw"
      />
    )
  return (
    <span className="tu-sv-still" aria-hidden="true">
      {STILLS[slug]}
    </span>
  )
}
