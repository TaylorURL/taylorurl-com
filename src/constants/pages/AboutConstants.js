import { PORTFOLIO_AVERAGES } from '@constants/portfolio/PortfolioConstants'
import { ABOUT_PAGE as TAYLORWEBSITE_ABOUT } from '../taylorwebsite/TaylorwebsiteAboutConstants.js'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

const STUDIO_ABOUT = {
  seo: {
    title: 'About Trenton Taylor, Baytown Web Designer',
    description:
      'What a website from TaylorURL can do for your business: get you found, take bookings and payment, and save you hours. Built and run in Baytown, TX.',
  },

  hero: {
    title: 'Get more work from your website.',
    description:
      'I build websites for shops, trades, and small businesses around Houston, and I keep them running. Here’s what that can do for yours.',
  },

  /** `slug` is the service each row links to. */
  help: {
    heading: 'How I can help your business',
    items: [
      {
        slug: 'seo',
        title: 'More people find you',
        detail:
          'Each service you sell and each town you work can have its own page. I work on how you show up in Google every month.',
      },
      {
        slug: 'online-tools',
        title: 'You get paid after hours',
        detail: 'People book, order, or pay on the site, including when you’re closed.',
      },
      {
        slug: 'new-website',
        title: 'The phone rings about jobs',
        detail:
          'Your prices, hours, and how it works are on the page, so callers already know the basics.',
      },
      {
        slug: 'ad-tracking',
        title: 'You know which ads work',
        detail: 'You can see which ad or search your leads came from, so you know where to spend.',
      },
      {
        slug: 'automation',
        title: 'You get hours back',
        detail:
          'Software can copy orders between your tools, send the invoice, and remind people who haven’t paid.',
      },
      {
        slug: 'care',
        title: 'The site stays up to date',
        detail:
          'When your hours or prices change, you text me and I change them. Hosting, backups, and security are included.',
      },
    ],
  },

  terms: {
    heading: 'What you can count on',
    paragraphs: [
      'You get a plan and a price in writing before any work starts. If the monthly ever changes, I’ll tell you in writing well before I charge it.',
      'You deal with me the whole way through, with no account manager or support queue in between. Your domain is yours and stays in your name.',
      'We can do the whole project by phone, text, and email, so you never have to meet in person.',
    ],
  },

  // Read off the portfolio so a re-measured client never leaves a stale average here.
  proof: {
    heading: 'How fast the sites load',
    body: `Across the client sites already live, the average score in Google’s PageSpeed test is ${PORTFOLIO_AVERAGES.mobile} out of 100 on a phone and ${PORTFOLIO_AVERAGES.desktop} on a computer, rounded to the nearest point.`,
  },

  place: {
    heading: 'Where I work',
    body: 'I work with local businesses around Baytown, Mont Belvieu, Channelview, Crosby, La Porte, Deer Park, Pasadena, and the rest of the Houston area.',
  },

  person: {
    heading: 'Who you’ll be working with',
    photoAlt: 'Trenton Taylor and his wife, Whitney',
  },
}

/* Branches on the build-time literal so the other site's copy is dropped from the bundle. */
export const ABOUT = IS_SECOND_SITE ? TAYLORWEBSITE_ABOUT : STUDIO_ABOUT
