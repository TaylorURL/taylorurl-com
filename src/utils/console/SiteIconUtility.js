// Written by `scripts/console/SiteIconCaptureService.py` along with the icon files; rerun it when a site
// changes its mark. Hosts not listed fall back to their favicon, then a lettered tile.

// Pale artwork that disappears on a light tile.
const DARK_GROUND = new Set(['deluxfitbyangie.com'])

const CAPTURED = new Set([
  'baytowngokarts.com',
  'baytownwebdevelopment.com',
  'ccscaleservices.com',
  'deluxfitbyangie.com',
  'deluxlavello.com',
  'dickinsonbayoufleeting.com',
  'djrxexcellence.com',
  'faded-barbershop.com',
  'hollingsheadharbor.com',
  'impressivaprinting.com',
  'rootriseholdings.com',
  'setxfootball.org',
  'smyrnatools.com',
  'taylor.website',
  'taylorurl.com',
  'tiretracker.app',
])

export function capturedIcon(host) {
  return CAPTURED.has(host) ? `/site-icons/${host}.png` : null
}

export function iconGround(host) {
  return DARK_GROUND.has(host) ? 'dark' : 'light'
}
