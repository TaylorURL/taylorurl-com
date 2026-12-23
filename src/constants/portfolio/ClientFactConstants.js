/* What one client's site does, in a sentence, for a page that shows it beside others. Each is a fact
   from that client's entry or case study. */
const FACTS = {
  'southeast-arbor-care':
    'Every service and every town the trucks work has its own page, and on a phone the number stays at the bottom of the screen.',
  'compound-scale-services':
    'Every part has a page of its own, and a customer sends the whole list to sales for one quote.',
  'impressiva-printing':
    'Customers upload their artwork, approve the proof and follow the job on the site.',
  'dickinson-bayou-fleeting':
    'The monthly rates are on the home page, and the phone number is on every screen.',
  'dylan-jordan-real-estate':
    'Buyers look by town, save the homes they like and put the shortlist side by side.',
  'delux-financial-solutions':
    'Four services are compared side by side, and every page is in English and Spanish.',
  'faded-barber-shop': 'It says which days are walk-in, the one thing most callers want to know.',
  'deluxfit-by-angie':
    'A member signs in for the training library, their progress and their bookings.',
  'setx-football':
    'A parent registers and orders the shirts without making a login first, then pays after sign-up.',
  'hollingshead-harbor':
    'The job application is a page of its own, because a deckhand fills it in once, on a phone, standing on a dock.',
  'smyrna-tools':
    'Every mixer, tractor and trailer a concrete producer owns, and the operators running them, behind one sign-in.',
  tiretracker:
    'My own product for commercial tire shops. A technician logs the tire, the photos and a signature at the roadside.',
}

/** The sentence for a client's site, or its full description when none is written. */
export function clientFact(project) {
  return FACTS[project.slug] ?? project.description
}
