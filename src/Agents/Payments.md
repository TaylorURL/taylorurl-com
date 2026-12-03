# Payments and client sites

## Purchases

- Create projects only in `api/stripe-webhook.js`. The buyer pays before having an account, so the browser can't be trusted to record a purchase; the Stripe signature is the security.
- Keep the uniqueness rule on the checkout session. Stripe retries deliveries, and the rule turns two deliveries into one project.
- In `api/checkout-link.js`, never make a quoted checkout below the floor in `src/constants/checkout/PricingConstants.js`.

## Proposal pay page

- `/pay` is public and takes no sign-in, so it never sends a price. It sends the profile key and the names of the ticked add-ons; `api/proposal.js` reads every figure off the profile and refuses a name the profile doesn't offer.
- The key (18 random bytes, printed on the sheet) is the whole of the access.
- A paid or expired profile still reads and says which, but opens no checkout.
- The checkout carries the same one-use claim key as a hand-made link, so the webhook opens the account and project the same way.

## Quarterly lines

Stripe checkout allows one subscription interval. Charge longer lines their first period at checkout, and let `lib/services/stripe/StripeProposalService.js` open each as its own subscription from the webhook, starting one period on. Open each under a key named after the checkout so a retried delivery finds it done.

## Site status

Client site middleware asks `api/site-status.js` whether to serve. Answer no only when an invoice is unpaid a week past due. Read Stripe live; the edge caches the answer for five minutes. No row, no customer or an exemption all mean serve: a site up by mistake costs less than one down by mistake.

## Client files

Large client files go in the `client-files` Blob store, served as downloads at `/files/<path>` via `vercel.json`. The store is public; put nothing private in it.

## Console identity

Take identity only from the session the browser presents, never from an account id in the request. Studio screens hold every request to the admin role in `lib/services/db/DBClientService.js`. Client screens forward the session to the Supabase function that owns the data and let it decide.

## Visitors

- A visitor is a person, not a tab. File each hit against the browser id and a keyed hash of the connection; either match means the same person. Hash the address per site and never store it.
- A visit is a run of hits with no half-hour gap. The same page reopened within thirty seconds is one view.
- Live count is people who beat in the last ninety seconds; a closing page leaves the count at once. The database signals the console on arrive, move and leave; the poll only catches silent exits.
