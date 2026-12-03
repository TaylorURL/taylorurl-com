import { PORTFOLIO_AVERAGES } from '@constants/portfolio/PortfolioConstants'
import { ABOUT_PAGE as TAYLORWEBSITE_ABOUT } from '../taylorwebsite/TaylorwebsiteAboutConstants.js'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

/**
 * What the about page says, for whichever site is building.
 *
 * `@views/About` renders one layout and takes every sentence from here, so the
 * second site is a body of copy rather than a second view: a section added to
 * the page is added once, and neither site can quietly lose it.
 *
 * The studio's values are transcribed from where they were written into the
 * view, down to the wording and the punctuation, because this file existing
 * must not move a page that has been indexed for a year.
 *
 * - `story.paragraphs` are the three under the story heading, in order.
 * - `stats` are the figures in the panel, each a written `value` and its label.
 * - `place` is the card beside the story: the label over it and the paragraph
 *   that says where the work happens.
 * - `work` and `processIntro` are the two section headings, each written as a
 *   first line and the rest of the sentence.
 * - `closing` is the ask at the foot of the page.
 */
const STUDIO_ABOUT = {
  seo: {
    title: 'About Trenton Taylor, Baytown Web Designer',
    description:
      'TaylorURL is Trenton Taylor, a web designer and developer in Baytown, TX, bringing customers to shops, trades, and small businesses around Houston.',
  },

  hero: {
    eyebrow: 'About Me',
    title: 'I build websites that bring you customers.',
    description:
      'I am Trenton Taylor, a web designer and developer. I answer the phone, I build the site, and when your hours change you text me.',
  },

  // The line under the photograph, in his words. The photo is of him and
  // Whitney; the dogs are named because they are part of the household a
  // reader is being introduced to, not because they are in the frame.
  photo: {
    alt: 'Trenton Taylor and his wife, Whitney',
    caption:
      'That’s me and my wife, Whitney. We also have two German Shepherds, who didn’t make it into the picture.',
  },

  story: {
    eyebrow: 'My Story',
    heading: 'Baytown shops end up with one of two websites.',
    paragraphs: [
      'One is an agency build that cost more than the shop could justify and looks like every other site that agency sells. The other went up on a free builder years back and still shows hours that changed a while ago.',
      'I started TaylorURL in Baytown to be the third option. Every site starts from an empty file, and when yours needs to change, you text me and I change it. There is no account manager and no support queue in between.',
      'Hosting, backups, monitoring and any update you need are in the price, and if the monthly ever changes you hear about it in writing well before it is charged. The domain is yours and stays in your name.',
    ],
  },

  // The two measured figures are read off the portfolio rather than written
  // here. Both were literals, and a literal is the kind nobody revisits: one
  // re-measured client left this page averaging a set of scores the portfolio
  // no longer held. The page names no count of clients; the scores are the
  // claim, and a count is a number a reader holds against the business.
  stats: [
    { value: '2–4 weeks', label: 'Average build time' },
    { value: String(PORTFOLIO_AVERAGES.mobile), label: 'Average mobile speed score' },
    { value: String(PORTFOLIO_AVERAGES.desktop), label: 'Average desktop speed score' },
    { value: 'Under an hour', label: 'Typical reply time' },
  ],

  place: {
    label: 'Baytown, TX',
    body: 'Working with local businesses around Baytown, Mont Belvieu, Channelview, Crosby, La Porte, Deer Park, Pasadena, and the rest of the Houston area. The whole project happens by phone, text, and email. No in-person meeting is required.',
  },

  values: [
    {
      title: 'Nobody else has this site',
      description:
        'Your site starts as an empty file, not a theme with your logo dropped into it. Nothing on it loads that you did not ask for, and it looks like your shop instead of the one across town.',
    },
    {
      title: 'Your messages land on my phone',
      description:
        'No account manager sits between you and the build. You text or email, I read it, and the answer usually comes back inside the hour.',
    },
    {
      title: 'Live in two to four weeks',
      description:
        'Most sites go live inside a month. The time goes into building the thing rather than into meetings about building it. You tell me about the business, I get to work.',
    },
    {
      title: 'Built for local businesses',
      description:
        'Plumbers, barbers, printers, restaurants, contractors. Businesses that get looked up on a phone before anyone walks in, and that need somebody who picks up when the hours change.',
    },
  ],

  work: {
    eyebrow: 'How I Work',
    headingLine: 'Why owners',
    accentText: 'work with me.',
    lede: 'Four things I will not budge on, whatever the shop does and whatever the site costs.',
  },

  processIntro: {
    eyebrow: 'Process',
    headingLine: 'Four steps from',
    accentText: 'first call to launch.',
    lede: 'This is the whole build, start to finish. There is no twelve-step onboarding behind it.',
  },

  process: [
    {
      num: '01',
      title: 'You reach out',
      description:
        'Tell me about the business and what you need. A few sentences is plenty. There is no thirty-field intake form.',
      you: 'Send me a message',
      me: 'Reply usually within the hour',
    },
    {
      num: '02',
      title: 'I plan it out',
      description:
        'You get a written plan with the price on it. Nothing gets built until you tell me the plan is right.',
      you: 'Look it over and give feedback',
      me: 'Send a plan and a price in writing',
    },
    {
      num: '03',
      title: 'I build it',
      description:
        'You watch it come together on a preview link rather than in a status email. Say the word at any point and I change it there and then.',
      you: 'Review and request changes',
      me: 'Build, test, and polish',
    },
    {
      num: '04',
      title: 'Launch and look after it',
      description:
        'Your site goes live. Hosting, backups and updates stay on my side, so nothing technical ever lands on your desk.',
      you: 'Run the business',
      me: 'Keep everything running',
    },
  ],

  // The page joins the heading and its tail into one sentence and supplies the
  // full stop where the tail has none, so the two sites can write it either way.
  closing: {
    eyebrow: 'Get in Touch',
    heading: 'Tell me about',
    accentText: 'the business',
    description:
      'A few sentences on what you do and who you want walking in. You usually get a reply within the hour: a straight answer on fit, then a plan and a price.',
  },
}

/**
 * The page for whichever site is building.
 *
 * Compared against the substituted literal rather than looked up, so the site
 * that lost is dropped from the bundle instead of shipping the other offer's
 * copy inside this one.
 */
export const ABOUT = IS_SECOND_SITE ? TAYLORWEBSITE_ABOUT : STUDIO_ABOUT
