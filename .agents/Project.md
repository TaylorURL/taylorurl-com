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

- Shared styles are in `src/styles/site.css`; taylor.website's colors are in `src/styles/taylorwebsite.css`.
- Content sits within 1240px. Body text is 17px, page headings stop at 60px, closing headings at 48px, and rules are 1px.
- Yellow is a small marker on taylorurl.com only. taylor.website is blue on white.
- Show another company's logo wherever its name is the source or the destination, with `BrandLogo` from `src/components/marks/`.

## Chat assistant

Keep the assistant off this platform: a serverless function can't hold a thread open. `api/live-chat.js` only meters turns and forwards them. When the assistant is down, don't draw the widget, and let an open thread still take an email address and mail it on.

## Public repo

The repo is public. Put no Stripe id, customer mailbox or suppressed domain in source, and use only RFC 2606 reserved domains in fixtures. `scripts/repo/PublicRepoCheckService.js` fails the tests otherwise.

## Other files

- `Payments.md`: read before touching checkout, proposals, Stripe, site status or client files.
- `Console.md`: read before touching console sign-in, admin checks or visitor counting.
