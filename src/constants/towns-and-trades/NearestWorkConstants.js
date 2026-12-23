/* For a trade with no client of its own: the two client sites whose job is closest to that trade's,
   nearest first. */
const NEAREST = {
  plumbing: ['southeast-arbor-care', 'impressiva-printing'],
  hvac: ['compound-scale-services', 'southeast-arbor-care'],
  electrical: ['impressiva-printing', 'southeast-arbor-care'],
  roofing: ['southeast-arbor-care', 'dylan-jordan-real-estate'],
  fencing: ['dickinson-bayou-fleeting', 'southeast-arbor-care'],
  concrete: ['compound-scale-services', 'dickinson-bayou-fleeting'],
  landscaping: ['southeast-arbor-care', 'dickinson-bayou-fleeting'],
  'pest-control': ['southeast-arbor-care', 'delux-financial-solutions'],
  storage: ['dickinson-bayou-fleeting', 'compound-scale-services'],
  towing: ['southeast-arbor-care', 'compound-scale-services'],
  dentist: ['faded-barber-shop', 'delux-financial-solutions'],
  chiropractor: ['deluxfit-by-angie', 'faded-barber-shop'],
  'law-firm': ['delux-financial-solutions', 'dylan-jordan-real-estate'],
  restaurant: ['faded-barber-shop', 'setx-football'],
}

/** Portfolio slugs for a trade; empty for one with a client. */
export function nearestWork(trade) {
  return NEAREST[trade] ?? []
}

/* The other client sites each of those pages links to by name. */
const ALSO = {
  plumbing: ['speedway-146', 'dickinson-bayou-fleeting', 'dylan-jordan-real-estate'],
  hvac: ['dickinson-bayou-fleeting', 'dylan-jordan-real-estate'],
  electrical: ['dylan-jordan-real-estate', 'deluxfit-by-angie'],
  roofing: ['deluxfit-by-angie', 'compound-scale-services'],
  fencing: ['deluxfit-by-angie', 'compound-scale-services', 'faded-barber-shop'],
  concrete: ['faded-barber-shop', 'delux-financial-solutions'],
  landscaping: ['faded-barber-shop', 'delux-financial-solutions', 'setx-football'],
  'pest-control': ['setx-football', 'smyrna-tools'],
  storage: ['setx-football', 'smyrna-tools', 'speedway-146'],
  towing: ['speedway-146', 'dickinson-bayou-fleeting', 'dylan-jordan-real-estate'],
  dentist: ['setx-football'],
  chiropractor: ['delux-financial-solutions', 'setx-football', 'smyrna-tools'],
  'law-firm': ['setx-football', 'smyrna-tools', 'speedway-146'],
  restaurant: ['dickinson-bayou-fleeting', 'dylan-jordan-real-estate', 'southeast-arbor-care'],
}

/** Portfolio slugs a trade's page names under its pictures; empty for one with a client. */
export function alsoLive(trade) {
  return ALSO[trade] ?? []
}
