<p align="center">
  <img src="public/images/TaylorURL-Logo.png" width="200" alt="TaylorURL" />
</p>

<h1 align="center">TaylorURL</h1>

<p align="center">
  <b>Custom websites and JavaScript applications for local businesses.</b>
</p>
<p align="center">
  The studio site for TaylorURL LLC — a prerendered React marketing site.<br />
  Live at <a href="https://taylorurl.com">taylorurl.com</a>.
</p>
<p align="center">
  <sub>Published for reading. Proprietary — see <a href="LICENSE.md">LICENSE.md</a>. Outside contributions are not accepted.</sub>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-2026.36.105-2f6bff?style=for-the-badge" alt="Version 2026.36.105" />
  <img src="https://img.shields.io/badge/React-19-2f6bff?style=for-the-badge&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-7-2f6bff?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 7" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3-2f6bff?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 3" />
  <img src="https://img.shields.io/badge/Supabase-4f86ff?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Vercel-2f6bff?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
</p>

<br />

## Why TaylorURL

Most small-business sites are either a static template that never ranks or a single-page app that hands crawlers an empty shell. TaylorURL is the studio's own site built to do the opposite: every route is rendered to real static HTML at build time with per-page meta and JSON-LD, and analytics are first-party and cookieless — no third-party trackers, no cookie banner.

<table width="100%">
  <tr>
    <td width="50%" valign="top">
      <h3 align="center">Built to rank</h3>
      <p align="center">Every route is prerendered to static HTML at build time with per-page meta and JSON-LD, so crawlers get real SEO markup instead of an empty SPA shell.</p>
    </td>
    <td width="50%" valign="top">
      <h3 align="center">Cookieless analytics</h3>
      <p align="center">Pageviews are posted to a first-party analytics ingest function — no third-party trackers, and no cookie banner.</p>
    </td>
  </tr>
</table>

<br />

## Stack

| Layer                | Technology                                                                     |
| :------------------- | :----------------------------------------------------------------------------- |
| UI                   | React 19 + React Router 7                                                      |
| Build & dev          | Vite 7 with custom prerender, sitemap, feed and llms.txt plugins               |
| Styling              | Tailwind CSS 3, on the token block in `src/index.css`                          |
| Animation            | Framer Motion 12                                                               |
| Charts               | `recharts` — the traffic console                                               |
| Icons                | `lucide-react`                                                                 |
| WebGL effects        | `ogl` — particles, aurora backdrop                                             |
| Backend              | Supabase Edge Functions + Postgres (email capture, analytics, error reporting) |
| Auth                 | Supabase Auth — accounts, with a role per profile                              |
| Analytics            | First-party, cookieless                                                        |
| Outbound mail        | Resend for enquiries and the newsletter; Nodemailer and IMAP for outreach      |
| SEO                  | `react-helmet-async` + build-time static prerender                             |
| Serverless & hosting | Vercel Functions + Vercel                                                      |

## Getting started

```bash
npm install
npm run dev           # Vite dev server
npm run build         # production build, then static prerender of every route
```

No environment configuration is required to run the site locally. The forms and the console's sign-in reach the backend with a publishable key, which row-level security scopes to what an anonymous reader may already see.

`lib/` is part of the browser build, not only the serverless runtime. The console's outreach section reads a prospect the same way the pipeline writes one, so `src/app/utils/outreachOpportunity.js` imports `lib/outreach/platforms.js` and the build fails there if that directory is missing. Anything that carves the tree up — a partial checkout, a deploy that ships only `src/`, a branch holding the console without the pipeline — has to carry `lib/` with it.

### Scripts

| Script                         | Does                                                                                              |
| :----------------------------- | :------------------------------------------------------------------------------------------------ |
| `npm run dev`                  | Start the Vite dev server.                                                                        |
| `npm run build`                | Production build, then static prerender of every route.                                           |
| `npm run capture:portfolio`    | Regenerate the portfolio preview images in `public/portfolio/`.                                   |
| `npm run audit:portfolio`      | Read every live site the portfolio names and report where the recorded copy no longer matches it. |
| `npm run capture:review-logos` | Regenerate the reviewer logos in `public/images/reviews/` from each client's own site.            |
| `npm test`                     | Run the check suite.                                                                              |
| `npm run lint`                 | Lint with ESLint.                                                                                 |
| `npm run lint:fix`             | Lint and auto-fix.                                                                                |
| `npm run format`               | Format the repo with Prettier.                                                                    |
| `npm run format:check`         | Check formatting without writing.                                                                 |

## Architecture

```mermaid
flowchart TD
    V["Visitor"] --> Site["Marketing site: React + Vite, prerendered on Vercel"]
    Any["Every tracked site"] -->|"pageview, heartbeat, pageleave"| IN["Analytics ingest"]
    IN --> DB[("Postgres, RLS-locked")]
    Site -->|"Trustpilot rating"| TP["api/trustpilot.js"] --> TB["Trustpilot TrustBox data"]
    Site -->|"newsletter + email capture"| DB
    Site -->|"enquiry"| CT["api/contact.js"] --> RS["Resend"]
    Site -->|"uptime + incidents"| SF["api/status-feed.js"] --> MON["Uptime monitor"]
    Console["/console"] -->|"signed-in session"| AN["api/analytics.js"] --> DB
```

## How it works

- **Prerendered for SEO.** The site is a React SPA that also renders every route to static HTML at build time. `vite/prerender-plugin.js` loads `src/entry-server.jsx` through Vite's SSR loader — no headless browser — and writes a real document per route, directory-style URLs plus a top-level `404.html`.
- **Real markup in the head.** React 19 hoists each page's `react-helmet-async` title, meta, canonical, Open Graph, and JSON-LD into the prerendered `<head>`, and `vite/sitemap-plugin.js`, `vite/feed-plugin.js` and `vite/llms-plugin.js` emit `sitemap.xml`, `feed.xml` and `llms.txt` from the same route table.
- **Targeted at local search.** Pages carry `geo.*` meta and a `LocalBusiness` / `ProfessionalService` schema for Baytown, TX and the greater Houston area. The work is carried out from Baytown and there is nowhere a visitor can be met, so the schema's address stops at the locality and `areaServed` carries the reach as a circle plus the markets the service pages name.
- **The console asks for a sign-in.** `/console/status` is the uptime monitor's board and is open to anyone; it reports on no account. Every other section verifies the session against the project, and the database functions decide what that account may read, so the page chooses what to show and never what it is allowed to fetch.
- **One tracker, every site.** The collector serves the browser tracker that every site TaylorURL runs includes with a single script tag, so a change to what gets collected is one deploy rather than a dozen releases. Hits carry no address and no cookie: the country comes from the browser's own timezone, the session and visitor ids are random numbers in the browser's storage, and the collector accepts a hit only from the origins its site is registered with.
- **Type is served from this origin.** Geist and Geist Mono are two variable woff2 files in `public/fonts/`, declared as `@font-face` in `src/index.css` and preloaded from `index.html`, so the first paint waits on nothing third-party.
- **Secrets stay on the server.** Newsletter subscribers and lead submissions are written to Postgres tables whose RLS is locked to the service role — the browser's publishable key can neither read nor write them.

## Blog

Articles are data, not pages. Each one is an object in `src/app/data/blog/` carrying its title, category, date and body blocks, and everything downstream is derived from that list: the cards, the article route, the sitemap entry, the feed entry, the prerendered HTML, and the JSON-LD. Publishing is appending an object and one line naming its series.

Two axes cross over the same articles. A **category** — one of five — says what an article is about and drives the filter row. A **series** — one of six, defined in `src/app/data/blog/series.js` — says which running body of work it belongs to, gets its own page at `/blog/series/<slug>`, and is what a reader follows from one article to the next three. An article belongs to exactly one series; a series with nothing in it yet is defined in the register but appears nowhere on the site. Every article page carries a share row and the accounts the business posts from, both plain links, so no network's script loads on a reader who only scrolled past.

## Project structure

```
taylorurl-com/
├── api/                       Vercel serverless functions — the enquiry form, checkout and the Stripe webhook, the live chat, the ratings and status proxies, the analytics and console reads, the mailing list, the outreach and social pipelines on their schedules, and the public speed check and site audit
├── brand/                     The social post generator and the faces it draws with
├── lib/                       Shared by the functions under api/ and by the console bundle
│   ├── db/                    Paged reads, the two Supabase clients and the door in front of them, and the shapes a value takes before it reaches a column
│   ├── http/                  Request guards, the timed fetch, the scheduler check, and the console's edge proxy
│   ├── live-chat/             How much of the assistant one connection gets, and what a typed message is read for before a turn is spent
│   ├── mail/                  The mailing list's audience, issues, catalogue, bodies and identity
│   ├── outreach/              The pipeline's rules, limits, message and address checks
│   │   └── openers/           The letters the sender can open with, one file each, listed by the registry beside them
│   ├── social/                The social queue, its watch and the announcement
│   ├── speed-check/           How a public speed reading is worded
│   └── time/                  The zone every time in this project is read in
├── public/                    Static assets — logo, share card, portfolio shots, robots.txt, the Geist woff2 files
├── scripts/                   The check suite `npm test` runs, plus the capture, audit and regeneration tools
│   └── migrations/            The SQL each change to the outreach tables was applied with, newest last
├── vite/                      Build plugins (prerender, sitemap, feed, llms.txt, review schema, head order, inline script) + shared route table
├── .github/workflows/         CI (the required `check` context), the attribution gate, and the portfolio captures
├── src/
│   ├── app/
│   │   ├── components/        Layout, Navigation, mockups, Seo
│   │   │   └── reactbits/     WebGL + motion effects (Aurora, Particles, ShinyText…)
│   │   ├── views/             Route views (Home, Services, Portfolio, Blog, Console…)
│   │   │   ├── analytics/     Charts, and the number formatting under lib/
│   │   │   ├── console/       Console shell: sidebar, pages, and the section catalogue, tokens and shortcuts under lib/
│   │   │   ├── status/        The uptime board, the console's public section
│   │   │   ├── home/          The home page's sections, its chart, and the four hero presentations
│   │   │   ├── start/         The configurator's steps, and the ground and look questions under lib/
│   │   │   ├── tools/         The public tools: the Google presence check, logo cleaner and QR generator
│   │   │   ├── services/      The blocks a service page is built from
│   │   │   ├── notes/         The newsletter archive's artwork, body renderer, and date formats
│   │   │   ├── subscription/  The frame the confirm and unsubscribe pages report into
│   │   │   └── auth/          Shared shell and field for Log In, Sign Up, and the password reset pages
│   │   ├── hooks/             session, two-factor, theme, analytics feed, toast, blog filters, scroll
│   │   ├── constants/         navigation, seo, animations, grounds, mesh, routes
│   │   ├── data/              blog articles, portfolio, trades and tools, pricing, reviews, newsletter issues
│   │   ├── tools/             QR encoding and drawing, the logo cutout, the zip, and how a site reading is worded
│   │   └── utils/             blog-HTML sanitization (DOMPurify), validation, domain formatting, retrying lazy imports, the newsletter's email template, how a prospect's audit score reads
│   ├── entry-server.jsx       Prerender entry (react-dom/server)
│   └── main.jsx               Browser entry
└── vercel.json                Security headers + caching
```

Vite writes a content hash into every filename under `/assets`, so one of those files cannot change without changing its name. `vercel.json` serves them `immutable` for a year on that basis; the documents themselves stay on `must-revalidate`, so a deploy is live on the next request.

## License

Copyright (c) 2026 TaylorURL LLC. All rights reserved. See [LICENSE.md](LICENSE.md).

<br />

<p align="center">
  <sub>Custom sites for local businesses — built to rank, wired to convert.</sub>
</p>
