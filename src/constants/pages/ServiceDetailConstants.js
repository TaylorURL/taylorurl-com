import { ALL_SERVICES } from '@constants/pages/ServiceConstants'
import { SERVICE_PAGES as TAYLORWEBSITE_PAGES } from '../taylorwebsite/TaylorwebsiteServiceDetailConstants.js'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'
import { SOFTWARE_DETAIL } from './ServiceDetailSoftwareConstants.js'
import { WEBSITE_DETAIL } from './ServiceDetailWebsiteConstants.js'

// How an owner would put it, by service slug.
const SAID = {
  'new-website': 'I need a website.',
  redesign: 'My site looks ten years old.',
  'online-tools': 'Let people book online.',
  'business-email': 'I want email at my own name.',
  'ad-tracking': 'Which ad made the phone ring?',
  seo: 'Get me found on Google.',
  care: 'Keep it running for me.',
  'mobile-apps': 'We need a phone app.',
  'desktop-apps': 'The office needs its own software.',
  automation: 'I’m typing the same thing twice.',
  'ai-integration': 'Could AI answer the easy ones?',
}

/**
 * Each service with, where the shared view renders it, its page.
 * The studio quotes each project, so its pages publish no offer; the subsidiary prices on the page.
 * The studio pages are built inside the branch: a top-level const with `.map()` is kept by the bundler even when unused.
 */
export const SERVICE_PAGES = IS_SECOND_SITE
  ? TAYLORWEBSITE_PAGES
  : ALL_SERVICES.map(service => ({
      ...service,
      said: SAID[service.slug],
      ...WEBSITE_DETAIL[service.slug],
      ...SOFTWARE_DETAIL[service.slug],
    }))
