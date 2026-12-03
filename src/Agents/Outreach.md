# Chat assistant and outreach

## Chat assistant

The assistant runs off-platform, since a serverless function can't hold a thread open. `api/live-chat.js` meters turns and forwards them. When the assistant is down, the widget isn't drawn; an open thread still takes an email address and mails it on.

## Outreach decisions

- Chains (letters, delays, what adds and removes a business) live in the `chainwork` dependency so a second site can run them. Change decisions there, not here.
- `lib/constants/outreach/chains` holds the chains: one file per standing chain, and `TriggeredChainConstants.js` for the six that fire on a defect read off the row.
- Install studio facts (time zone, held domains, owned domains) into the package from this repo.

## Sending

`api/outreach/send.js` drafts every message but sends only when `sending_enabled` is on in the console and `OUTREACH_SEND_ARMED` is set on the deployment. Either off keeps it a draft.

## Call List

Code lives in `lib/utils/outreach/prospects/`.

- `CallScoreUtility.js` multiplies three readings: owner picks up, needs a site, can pay. One bad reading sinks the business. Owner and budget start from Census trade figures (loaded by `scripts/db/census-trade-metrics.py`); once a trade has twenty answered calls, its own pick-up rate replaces the Census figure.
- `CallListUtility.js` drops rows that would waste a call:
  - a chain: the same name on three or more listings in two or more towns
  - a number on three or more listings under different names (head office or lead network)
  - a Google listing with no reviews, unless it's a new company from state filings
  - a listing with twenty times its trade's normal reviews, smoothed (a mall, park or flea market)
  - anything Google marks closed
- `CallUtility.js` is the door every path onto the list goes through. It turns away competitors (websites, apps, marketing) via `CompetitorUtility.js`, which reads looser than the mail side because filings carry no trade.
- What leads the list, ahead of any score: replies first, then preview-site activity (visits, minutes, pages, clicks; Make It Yours counts most), then businesses that only opened. They get rung whatever site they have.
- `EngagedUtility.js` ignores an open within ten minutes of the send (a mail scanner) and a visit within two minutes (a link checker). `lib/utils/outreach/FunnelUtility.js` counts the preview funnel with the same rules, and auto-replies never count.
- A call that becomes a real conversation goes to the sales pipeline with a follow-up day and leaves the list for good. The page counts the day against a goal of fifty.

## Social

- `SocialUtility.js` refuses a row it can't read rather than guess, and flags comments still in a group's approval queue so a call doesn't mention them as landed.
- A company's own move within 90 days multiplies the score: asking what a site costs by 2, a real exchange about their site by 1.5, a reaction or thanks by 1.25. Only the strongest counts. It's a multiplier, not points, so a business that can't pay doesn't climb on a like. It opens no door and never leads the list.
