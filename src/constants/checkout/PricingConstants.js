/** Minimum for a payment link, in cents. api/checkout-link.js refuses less; api/stripe-webhook.js uses it when no amount is set. */
export const BUILD_PRICE_CENTS = 100000
export const MONTHLY_PRICE_CENTS = 25000
