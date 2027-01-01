import { PORTFOLIO_AVERAGES } from '@constants/portfolio/PortfolioConstants'
import { ABOUT_PAGE as TAYLORWEBSITE_ABOUT } from '../taylorwebsite/TaylorwebsiteAboutConstants.js'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

const STUDIO_ABOUT = {
  seo: {
    title: 'About Trenton Taylor, Baytown Web Designer',
    description:
      'TaylorURL is Trenton Taylor, a web designer and developer in Baytown, TX, bringing customers to shops, trades, and small businesses around Houston.',
  },

  hero: {
    description:
      'I am Trenton Taylor, a web designer and developer. I answer the phone, I build the site, and when your hours change you text me.',
  },

  photo: {
    alt: 'Trenton Taylor and his wife, Whitney',
  },

  story: {
    heading: 'Baytown shops end up with one of two websites.',
    paragraphs: [
      'One is an agency build that cost more than the shop could justify and looks like every other site that agency sells. The other went up on a free builder years back and still shows hours that changed a while ago.',
      'I started TaylorURL in Baytown to be the third option. Every site starts from an empty file, and when yours needs to change, you text me and I change it. You never go through an account manager or a support queue.',
      'Hosting, backups, monitoring, and any update you need are in the price. If the monthly ever changes, I’ll tell you in writing well before I charge it. The domain is yours and stays in your name.',
    ],
  },

  // Read off the portfolio so a re-measured client never leaves a stale average here.
  speed: `The client sites already live average ${PORTFOLIO_AVERAGES.mobile} out of 100 on a phone and ${PORTFOLIO_AVERAGES.desktop} on a computer in Google’s PageSpeed test, rounded to the nearest point.`,

  place: {
    label: 'Baytown, TX',
    body: 'I work with local businesses around Baytown, Mont Belvieu, Channelview, Crosby, La Porte, Deer Park, Pasadena, and the rest of the Houston area. We can do the whole project by phone, text, and email, so you never have to meet in person.',
  },
}

/* Branches on the build-time literal so the other site's copy is dropped from the bundle. */
export const ABOUT = IS_SECOND_SITE ? TAYLORWEBSITE_ABOUT : STUDIO_ABOUT
