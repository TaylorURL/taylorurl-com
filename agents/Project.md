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

## Public repo

The repo is public. Put no Stripe id, customer mailbox or suppressed domain in source, and use only RFC 2606 reserved domains in fixtures. `scripts/repo/check-public-repo.js` fails the tests otherwise.

## Other files

- `Payments.md`: read before touching checkout, proposals, Stripe, site status, client files, console identity or visitor counting.
- `Outreach.md`: read before touching the chat assistant, outreach sending or the Call List.
