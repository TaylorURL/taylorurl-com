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

Stripe checkout allows one subscription interval. Charge longer lines their first period at checkout, and let `lib/services/stripe/StripeProposalService.js` open each as its own subscription from the webhook, starting one period on. Claim the proposal for the checkout first, then open each line under a key named after that checkout: a retried delivery finds it done, and of two paid checkouts only the first opens them. A second payment mails the studio a notice to refund one; if that notice fails, answer 500 so Stripe delivers again.

## Site status

Client site middleware asks `api/site-status.js` whether to serve. Answer no only when an invoice is unpaid a week past due. Read Stripe live; the edge caches the answer for five minutes. No row, no customer or an exemption all mean serve: a site up by mistake costs less than one down by mistake.

## Client files

Large client files go in the `client-files` Blob store, served as downloads at `/files/<path>` via `vercel.json`. The store is public; put nothing private in it.
