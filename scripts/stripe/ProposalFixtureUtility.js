// The saved proposal the pay page checks charge for, and the response their stand-in hosts answer with.

export const KEY = 'AbCdEfGhIjKlMnOpQrStUvWx'
export const PROFILE_ID = '00000000-0000-4000-8000-0000000000aa'

/** A proposal as it is stored: one-time, included and monthly lines. */
export const ITEMS = [
  { name: 'Website Design', price: 2500, per: 'once' },
  { name: 'Inventory SaaS', price: 0 },
  { name: 'Monthly Fee', price: 250, per: 'month', extra: 'Hosting, domain and maintenance' },
]
export const ADDONS = [
  {
    name: 'Google / Facebook Ads Setup & Management',
    price: 1000,
    per: 'quarter',
    extra: 'Not counting ad spend',
  },
  { name: 'Company Email Management & Spam Filtering', price: 25, per: 'month' },
  { name: 'Cold Outreach', price: 25, per: 'month' },
  { name: 'Email Marketing', price: 25, per: 'month' },
  { name: 'Lead Generation', price: 25, per: 'month' },
  { name: 'AI Integration', price: 25, per: 'month', extra: 'Not counting AI usage' },
]
export const ADS = ADDONS[0].name

export function profile(overrides = {}) {
  return {
    id: PROFILE_ID,
    client: 'Example Repair and Supply Inc.',
    items: ITEMS,
    addons: ADDONS,
    good_until: '2099-12-02',
    status: 'open',
    ...overrides,
  }
}

/** A JSON response, as Stripe or the database would send it. */
export const answer = (payload, status = 200) => ({
  ok: status < 400,
  status,
  headers: new Headers({ 'content-type': 'application/json' }),
  text: async () => JSON.stringify(payload),
  json: async () => payload,
})
