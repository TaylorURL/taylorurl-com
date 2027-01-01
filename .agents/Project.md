# Project

This repo builds taylorurl.com, the web studio's site and the client console (traffic, speed and uptime), and taylor.website, a smaller second site. Every page is prerendered to static HTML by the plugins in `vite/`, which also write the sitemap, RSS feed and llms.txt.

## Commands

Use Node 22.

- `npm run dev`
- `npm run build` builds taylorurl.com; `SITE=taylorwebsite npm run build` builds taylor.website.
- `npm test` runs the `__tests__/<Subject>.test.js` files beside the code and the checks in `scripts/`.
- `npm run lint` and `npm run format:check`

Pages and forms run locally with no setup. Functions in `api/` need server-side keys set in Vercel; `.env.example` lists each one.

## Folders

- `api/` holds the serverless functions and scheduled jobs.
- `lib/` holds code shared by the functions and the console.
- `scripts/` holds checks plus screenshot and audit tools.

## Two sites, one api tree

`SITE` picks the site. Both Vercel projects deploy all of `api/` and every cron, because `vercel.json` can't be keyed per site. Make every endpoint first check whether this deployment serves it; `lib/utils/http/__tests__/GuardUtility.test.js` fails when one doesn't.

## Design

- taylorurl.com's look is in `src/styles/taylorurl.css` with a `tu-` prefix; parts are in `src/components/site/`. The console has its own, described below. taylor.website keeps `src/styles/site.css` and `taylorwebsite.css`, and a studio change must leave its pages pixel for pixel the same.
- It is written for owners with no time: lead with what brings in money, first person, plain words, no published studio prices.
- White, pale and navy bands of left-aligned content within 1240px. Square corners, 1px rules, ruled rows instead of card grids. Page headings 56px (38 on a phone), sections 36 (28), closing 44 (32), body 17, nothing under 16.
- Yellow is a small marker on taylorurl.com only: the chosen price, the Paid key. taylor.website is blue on white.
- The cash register is a three.js model in `src/models/register/`, drawn live over a still. After changing the model, a view or a price board row, run `npm run capture:register` to redraw the stills.
- Show another company's logo wherever its name is the source or the destination, with `BrandLogo` from `src/components/marks/`.
- The console is colour blocks: Geist, 26px corners, no borders or shadows, one huge number a block, white ground. Tokens are the `[data-theme='console']` block in `src/styles/index.css`, classes are `console-*` in `src/styles/console.css`, parts are in `src/components/console/`.
- Put a console colour on with `data-color` (the `color` prop of `Panel`), which also flips the ink on it. Blue leads and holds forms, green is money in or healthy, yellow needs somebody, red is down, navy is the rail and the quiet extra, pale is everything else.
- Console lists are rounded rows, never tables. Picking a row opens a blue panel beside it, or over the list on a phone. Yellow is the one main button, navy the second.

## Chat assistant

Keep the assistant off this platform: a serverless function can't hold a thread open. `api/live-chat.js` only meters turns and forwards them. When the assistant is down, don't draw the widget, and let an open thread still take an email address and mail it on.

## Public repo

The repo is public. Put no Stripe id, customer mailbox or suppressed domain in source, and use only RFC 2606 reserved domains in fixtures. `scripts/repo/PublicRepoCheckService.js` fails the tests otherwise.

## Other files

- `Payments.md`: read before touching checkout, proposals, Stripe, site status or client files.
- `Console.md`: read before touching console sign-in, admin checks or visitor counting.
