import { BLOG_ARTICLES_1 } from './articles1.js'
import { BLOG_ARTICLES_2 } from './articles2.js'
import { BLOG_ARTICLES_3 } from './articles3.js'
import { BLOG_ARTICLES_4 } from './articles4.js'
import { BLOG_SERIES, POST_SERIES } from './series.js'

const ORIGINAL_POSTS = [
  {
    slug: 'does-my-business-need-a-website',
    title: 'Does My Business Actually Need a Website?',
    excerpt:
      "You've got a Facebook page, an Instagram, maybe even a Google listing. So do you really need a website? Short answer: yes. Here's the long answer.",
    category: 'Business',
    date: 'March 5, 2026',
    readTime: '4 min read',
    content: [
      {
        type: 'p',
        text: "I get this question a lot. And honestly, it's a fair one. You've got social media, you've got a Google Business listing, maybe you're even on Yelp. People can find you. So why spend money on a website?",
      },
      {
        type: 'p',
        text: "<strong>You don't own any of those platforms.</strong> Facebook changes its algorithm tomorrow and suddenly nobody sees your posts. Instagram decides to push Reels over everything else and your content disappears. Google tweaks its local pack and your listing drops. You have zero control over any of it.",
      },
      { type: 'h2', text: 'Your Website Is the Only Thing You Actually Own' },
      {
        type: 'p',
        text: "A website is your digital home base. It's the one place online where you control the message, the design, the content, and the experience. Nobody can change the rules on you. Nobody can bury your content because they changed an algorithm.",
      },
      {
        type: 'p',
        text: 'When someone Googles "plumber in Baytown" or "best barbershop near me," <strong>the businesses with real websites show up first.</strong> Google trusts websites more than social media profiles. That\'s just how it works.',
      },
      { type: 'h2', text: 'Social Media Is a Megaphone, Not a Storefront' },
      {
        type: 'p',
        text: "Social media is great for getting attention. But when someone wants to actually learn about your business — your services, your prices, your hours, how to contact you — they expect a website. If they click through from your Instagram and land on a Linktree with five random links, that's not a great look.",
      },
      {
        type: 'p',
        text: "Think about it from a customer's perspective. You're looking for a contractor to redo your kitchen. You find two options. One has a clean, professional website with photos of their work, clear pricing, and a contact form. The other has a Facebook page with posts from 2024. Who are you calling?",
      },
      { type: 'h2', text: "It Doesn't Have to Be Complicated" },
      {
        type: 'p',
        text: 'A lot of business owners think "website" means some massive, complicated thing that costs tens of thousands of dollars. It doesn\'t. A solid one-page or five-page site that loads fast, looks professional, and tells people what you do is often all you need.',
      },
      {
        type: 'p',
        text: "The key is that it's <strong>custom-built for your business</strong> — not some template that looks like every other site on the internet. Your business is unique. Your website should be too.",
      },
      { type: 'h2', text: 'The Bottom Line' },
      {
        type: 'p',
        text: "If you're a local business trying to grow, a website isn't optional anymore. It's the foundation everything else sits on. Social media drives people to your site. Google ranks your site. Customers trust your site. Without one, you're leaving money on the table.",
      },
    ],
  },
  {
    slug: 'why-your-wix-site-is-costing-you-customers',
    title: 'Why Your Wix Site Is Costing You Customers',
    excerpt:
      "Wix, Squarespace, GoDaddy builders — they're easy to use. They're also slow, bloated, and full of code that makes Google cringe.",
    category: 'Site Speed',
    date: 'February 20, 2026',
    readTime: '5 min read',
    content: [
      {
        type: 'p',
        text: "I am not here to trash Wix. It has a purpose. If you need a site up in an afternoon for a garage sale or a school project, it's fine. But if you're running an actual business and trying to get customers from the internet, <strong>a drag-and-drop builder is quietly working against you.</strong>",
      },
      { type: 'h2', text: 'The Speed Problem' },
      {
        type: 'p',
        text: 'Wix sites are slow. Not "kinda slow" — measurably, provably slow. The average Wix site loads in 4-6 seconds on mobile. Google recommends under 2.5 seconds. That matters because <strong>53% of mobile visitors leave a site that takes more than 3 seconds to load.</strong> That\'s not a stat I made up. That\'s from Google.',
      },
      {
        type: 'p',
        text: 'Why are they slow? Because every Wix page loads a pile of extra code you never asked for. Tracking scripts, animation files, their own platform code — it all gets dumped onto your page whether you need it or not. A simple five-page site should not be that heavy. But on Wix, it is.',
      },
      { type: 'h2', text: 'The SEO Problem' },
      {
        type: 'p',
        text: 'Google cares about site speed, how the site behaves on a phone, clean structure, and clear page titles. Wix makes all of those harder. The page structure it generates is bloated and messy. The web addresses are weird. The labels Google reads are limited. You can do SEO on Wix, but it is like running a race in boots — technically possible, but why would you?',
      },
      {
        type: 'p',
        text: 'Custom-built sites give you <strong>full control over every single thing Google looks at.</strong> Page titles, descriptions, heading order, image sizing, structure tags, sitemap — all of it. On Wix, you get whatever their builder decides to give you.',
      },
      { type: 'h2', text: 'The "It Looks Like Every Other Site" Problem' },
      {
        type: 'p',
        text: "Templates are templates. Even if you customize them, they still feel like templates. Your customers can tell. It's the same layouts, the same animations, the same stock-photo-heavy sections. When everyone in your industry has the same template, nobody stands out.",
      },
      { type: 'h2', text: 'The Cost Problem' },
      {
        type: 'p',
        text: "Wix isn't even that cheap when you do the math. Once you add a custom domain, remove ads, and get enough storage to be useful, you're on a monthly subscription that adds up year after year — for a slow website you don't really own. Over a few years, you've spent serious money on a site that's actively losing you customers.",
      },
      {
        type: 'p',
        text: "A custom site costs more upfront, sure. But it's faster, ranks better, converts more visitors, and <strong>you actually own it.</strong> Long-term, it's not even close.",
      },
      { type: 'h2', text: 'What to Do About It' },
      {
        type: 'p',
        text: "If your Wix site is your main source of leads and it's not performing, it might be time to graduate. A custom-built site designed for your business, optimized for Google, and built to load fast is the upgrade that actually moves the needle.",
      },
    ],
  },
  {
    slug: 'what-google-actually-cares-about-in-2026',
    title: 'What Google Actually Cares About in 2026',
    excerpt:
      'Forget keyword stuffing and meta tag hacks. Most of what Google weighs now is your website itself rather than your content.',
    category: 'SEO',
    date: 'February 8, 2026',
    readTime: '5 min read',
    content: [
      {
        type: 'p',
        text: 'SEO has changed a lot. If someone tells you to "just add more keywords" or "build a bunch of backlinks," they\'re stuck in 2015. Google in 2026 is smarter than that. Here\'s what actually matters now.',
      },
      { type: 'h2', text: 'Core Web Vitals Are Non-Negotiable' },
      {
        type: 'p',
        text: 'Google has three metrics it uses to measure how your site feels to use: <strong>Largest Contentful Paint (LCP)</strong>, <strong>Interaction to Next Paint (INP)</strong>, and <strong>Cumulative Layout Shift (CLS)</strong>. In plain English: how fast does the main content appear, how quickly does the page respond when you click something, and does stuff jump around while loading?',
      },
      {
        type: 'p',
        text: "If your site fails these metrics, Google pushes you down in search results. It's that simple. And most template-based sites fail at least one of them. Fast, well-built sites pass all three without trying.",
      },
      { type: 'h2', text: 'Mobile Experience Is Everything' },
      {
        type: 'p',
        text: 'Google uses mobile-first indexing. That means it looks at the mobile version of your site first, not the desktop version. If your site looks great on a laptop but falls apart on a phone, Google treats you like you have a bad site. Period.',
      },
      {
        type: 'p',
        text: "<strong>Over 60% of all searches happen on mobile.</strong> For local businesses, it's even higher. Someone searching \"AC repair near me\" at 2 PM on a Tuesday is on their phone. If your site doesn't work perfectly on that phone, they're going to the next result.",
      },
      { type: 'h2', text: 'E-E-A-T: Experience, Expertise, Authority, Trust' },
      {
        type: 'p',
        text: "Google wants to rank content from people who actually know what they're talking about. For local businesses, this means having a site that looks legitimate. Real photos (not stock), real testimonials, clear contact information, a physical address, and content that shows you know your craft.",
      },
      {
        type: 'p',
        text: "A janky template site with no real content doesn't signal expertise. A clean, custom site with real project photos, detailed service descriptions, and reviews with names on them does.",
      },
      { type: 'h2', text: 'Page Structure and Clean Code' },
      {
        type: 'p',
        text: 'Google reads your HTML. It looks for proper heading hierarchy (H1, H2, H3), semantic elements, alt text on images, structured data markup, and clean URLs. Most website builders generate messy code full of unnecessary divs and inline styles. Google has to work harder to understand it, and when Google has to work harder, <strong>you rank lower.</strong>',
      },
      { type: 'h2', text: 'Local SEO Still Wins for Local Businesses' },
      {
        type: 'p',
        text: "If you're a business in Baytown or the Houston area, local SEO is your best friend. That means your Google Business Profile is claimed and filled out, your name/address/phone is consistent everywhere online, you have local reviews, and your website mentions the areas you serve.",
      },
      {
        type: 'p',
        text: 'The combination of a fast, well-structured website and a strong Google Business Profile is how local businesses dominate search results in 2026. It is the basics, done properly.',
      },
    ],
  },
  {
    slug: 'how-fast-should-my-website-load',
    title: 'How Fast Should My Website Load?',
    excerpt:
      'Google publishes the target and then grades every site against it. Here are the grades on work I have shipped, including the ones that came back low.',
    category: 'Site Speed',
    date: 'January 25, 2026',
    readTime: '5 min read',
    content: [
      {
        type: 'p',
        text: "Fast enough is a published number, not an opinion. Your main content should be on screen within 2.5 seconds. The page should answer a tap within 200 milliseconds. Nothing should jump under somebody's thumb while it loads. Miss those and Google ranks you below sites that hit them, whatever your content says.",
      },
      {
        type: 'p',
        text: "Here is what that looks like on sites I have built. Delux Financial Solutions, a credit-education practice in Houston, scores 98 on mobile and 100 on desktop. Hollingshead Harbor, the marine arm of SRM, comes back at 91 and 99. Compound Industrial Scale Services in Huffman scores 93 on mobile. Faded Barber Shop in Liberty scores 96. Those are Google's own figures, each one the median of three runs.",
      },
      { type: 'h2', text: 'Why the High Ones Are High' },
      {
        type: 'p',
        text: 'Delux is the plainest of them, and the plainest is usually the fastest. Nothing on that site has to boot before the first word is readable, so there is nothing to wait for. The page arrives already assembled and the browser gets to draw it instead of building it.',
      },
      {
        type: 'p',
        text: 'That is most of the answer for the other three as well. None of them is doing anything clever. They are small, they are served from close to whoever asked, and they carry no code that the page does not use.',
      },
      { type: 'h2', text: 'And Why Two of Mine Are Not' },
      {
        type: 'p',
        text: 'Speedway 146, the go-kart track on TX-146 in Baytown, sits at 72 on mobile and 74 on desktop. It is carrying a cart, a Stripe checkout, and an authenticated staff back office, and that costs what it costs. Faded Barber Shop reads 96 on a phone and 70 on a laptop, because its page draws one continuous fade from long hair down to skin as you scroll, on a full-screen canvas, and a bigger canvas is more work.',
      },
      {
        type: 'p',
        text: 'A score on its own settles nothing. The question is whether what a page spends its time on is worth what the visitor pays for it. A track selling tickets has a reason. A five-page brochure site scoring 40 does not.',
      },
      { type: 'h2', text: 'What Slow Costs You' },
      {
        type: 'p',
        text: 'Amazon found that every extra 100 milliseconds of load time cost them one percent of sales. You are not Amazon, but the mechanism is the same and it is worse for a local trade, because somebody searching for a service on a phone is ready to buy right now. They are not browsing. They need a plumber, a mechanic, or a barber in the next hour, and they will take whichever site opens.',
      },
      { type: 'h2', text: 'Test Yours in Two Minutes' },
      {
        type: 'p',
        text: 'Go to pagespeed.web.dev, put your address in, and read the mobile column rather than the desktop one. Aim for 90 or better. If you are on Wix, Squarespace, or WordPress with a stack of plugins, expect somewhere between 30 and 60, and know that this is normal for those platforms rather than something you have done wrong.',
      },
      { type: 'h2', text: 'Speed Is Not Something You Add Afterwards' },
      {
        type: 'p',
        text: 'Almost everything that makes a page fast is decided before a line of it is written: how much code goes to the browser, how the images are sized, where the site is served from, and whether anything has to run before the first word appears. You can trim a slow site. You cannot retrofit a fast one. If your current site is slow, fixing it comes before new content and before anything else you were planning to add.',
      },
    ],
  },
  {
    slug: 'small-business-website-mistakes',
    title: '5 Website Mistakes Small Businesses Keep Making',
    excerpt:
      "I've seen hundreds of small business websites. These are the mistakes that show up over and over — and they're all fixable.",
    category: 'Business',
    date: 'January 12, 2026',
    readTime: '4 min read',
    content: [
      {
        type: 'p',
        text: "After building websites for local businesses for years, I've noticed the same problems showing up again and again. None of them are hard to fix, but they're surprisingly common. Here are the five biggest ones.",
      },
      { type: 'h2', text: '1. No Clear Call to Action' },
      {
        type: 'p',
        text: 'You\'d be surprised how many business websites don\'t tell visitors what to do next. There\'s no "Call Us" button, no "Get a Quote" form, no obvious next step. <strong>If someone lands on your site and has to figure out how to contact you, most of them won\'t bother.</strong>',
      },
      {
        type: 'p',
        text: 'Every page should have a clear action you want visitors to take. Call you, fill out a form, book an appointment — whatever it is, make it obvious and easy.',
      },
      { type: 'h2', text: '2. Using Stock Photos Instead of Real Ones' },
      {
        type: 'p',
        text: "People can spot stock photos instantly. The perfectly diverse group of coworkers high-fiving in a glass conference room? Nobody buys it. Use real photos of your business, your crew, your work. They don't have to be professional photography — phone photos in good lighting are fine. <strong>Real always beats polished.</strong>",
      },
      { type: 'h2', text: '3. Hiding Contact Information' },
      {
        type: 'p',
        text: 'Your phone number and address should be visible without scrolling. Put it in the header, put it in the footer, put it on every page. Some businesses bury their phone number on a "Contact Us" page three clicks deep. That\'s three clicks too many.',
      },
      { type: 'h2', text: '4. Ignoring Mobile Completely' },
      {
        type: 'p',
        text: "More than half your visitors are on their phone. If your site has tiny text, buttons too small to tap, or horizontal scrolling on mobile, you're losing customers every single day. <strong>Test your site on your phone right now.</strong> If it's annoying to use, it's annoying for everyone else too.",
      },
      { type: 'h2', text: '5. Setting It and Forgetting It' },
      {
        type: 'p',
        text: 'A website isn\'t a "build it once and never touch it" thing. Your business changes — new services, new hours, new staff, new photos. If your site still shows information from two years ago, it looks abandoned. Customers notice.',
      },
      {
        type: 'p',
        text: "You don't need to blog every week or redesign every year. But keeping your info current, your photos recent, and your content accurate is the bare minimum. A website that looks maintained signals a business that's active and trustworthy.",
      },
      { type: 'h2', text: 'The Good News' },
      {
        type: 'p',
        text: 'All of these mistakes are fixable. Some of them you can fix today. The bigger ones, like a redesign for mobile or replacing a template builder, take longer and are still worth doing. A website that avoids these five mistakes is ahead of most small business sites.',
      },
    ],
  },
]

const ALL_POSTS = [
  ...ORIGINAL_POSTS,
  ...BLOG_ARTICLES_1,
  ...BLOG_ARTICLES_2,
  ...BLOG_ARTICLES_3,
  ...BLOG_ARTICLES_4,
]

/**
 * Every article, newest first, each carrying the series it belongs to. The
 * membership is joined on here rather than written into the article files, so
 * an article's own file holds only its words.
 */
export const BLOG_POSTS = ALL_POSTS.map(post => ({
  ...post,
  series: POST_SERIES[post.slug] || null,
})).sort((a, b) => new Date(b.date) - new Date(a.date))

/**
 * The series that have something in them, newest article first inside each.
 * A series with no article yet is defined but not published: the register can
 * name where the writing is going before any of it has been written, and the
 * blog only ever shows a reader a shelf with something on it.
 */
export const BLOG_SERIES_INDEX = BLOG_SERIES.map(series => ({
  ...series,
  posts: BLOG_POSTS.filter(post => post.series === series.slug),
})).filter(series => series.posts.length > 0)

export function findSeries(slug) {
  return BLOG_SERIES_INDEX.find(series => series.slug === slug) || null
}

/**
 * The articles to read after this one. The rest of its series comes first,
 * because that is the thread the reader is already following; the shelf is
 * topped up from the same category when the series is short, so a new series
 * still ends its articles with somewhere to go.
 */
export function relatedPosts(post, limit = 3) {
  if (!post) return []
  const sameSeries = BLOG_POSTS.filter(
    other => other.slug !== post.slug && other.series && other.series === post.series
  )
  const sameCategory = BLOG_POSTS.filter(
    other =>
      other.slug !== post.slug &&
      other.category === post.category &&
      !sameSeries.some(seriesPost => seriesPost.slug === other.slug)
  )
  return [...sameSeries, ...sameCategory].slice(0, limit)
}
