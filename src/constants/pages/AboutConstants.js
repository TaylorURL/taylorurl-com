import { PORTFOLIO_AVERAGES } from '@constants/portfolio/PortfolioConstants'
import { ABOUT_PAGE as TAYLORWEBSITE_ABOUT } from '../taylorwebsite/TaylorwebsiteAboutConstants.js'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

/* The studio copy keeps its exact wording: the page has been indexed for a year. */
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

  // The dogs are named as part of the household, not because they are in the frame.
  photo: {
    alt: 'Trenton Taylor and his wife, Whitney',
    caption:
      'That’s me and my wife, Whitney. We also have two German Shepherds, who didn’t make it into the picture.',
  },

  story: {
    heading: 'Baytown shops end up with one of two websites.',
    paragraphs: [
      'One is an agency build that cost more than the shop could justify and looks like every other site that agency sells. The other went up on a free builder years back and still shows hours that changed a while ago.',
      'I started TaylorURL in Baytown to be the third option. Every site starts from an empty file, and when yours needs to change, you text me and I change it. There is no account manager and no support queue in between.',
      'Hosting, backups, monitoring and any update you need are in the price, and if the monthly ever changes you hear about it in writing well before it is charged. The domain is yours and stays in your name.',
    ],
  },

  // Read off the portfolio so a re-measured client never leaves a stale average here.
  speed: `Rounded to the nearest point, the client sites already live average ${PORTFOLIO_AVERAGES.mobile} out of 100 on a phone and ${PORTFOLIO_AVERAGES.desktop} on a computer in Google’s PageSpeed test.`,

  place: {
    label: 'Baytown, TX',
    body: 'Working with local businesses around Baytown, Mont Belvieu, Channelview, Crosby, La Porte, Deer Park, Pasadena, and the rest of the Houston area. The whole project happens by phone, text, and email. No in-person meeting is required.',
  },
}

/* Branches on the build-time literal so the other site's copy is dropped from the bundle. */
export const ABOUT = IS_SECOND_SITE ? TAYLORWEBSITE_ABOUT : STUDIO_ABOUT
