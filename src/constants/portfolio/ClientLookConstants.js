// Colours sampled from each client's own capture: the ground of its first screen, the ink on it,
// the colour of its main button and the ink on that.
const LOOKS = {
  'baytowngokarts.com': ['#0b0c0f', '#ffffff', '#dd1e2a', '#ffffff'],
  'ccscaleservices.com': ['#0f1c3c', '#ffffff', '#077c92', '#ffffff'],
  'deluxfitbyangie.com': ['#08080a', '#f4f2f1', '#f75965', '#08080a'],
  'deluxlavello.com': ['#0d1c30', '#ffffff', '#b89b61', '#0d1c30'],
  'dickinsonbayoufleeting.com': ['#000000', '#ffffff', '#ffffff', '#000000'],
  'djrxexcellence.com': ['#000e34', '#ffffff', '#e00f00', '#ffffff'],
  'faded-barbershop.com': ['#fdfbf9', '#0c0a08', '#0c0a08', '#ffffff'],
  'hollingsheadharbor.com': ['#16213c', '#ffffff', '#dd2725', '#ffffff'],
  'impressivaprinting.com': ['#c8281e', '#ffffff', '#0d0c0f', '#ffffff'],
  'setxfootball.org': ['#eff4f8', '#002768', '#c00030', '#ffffff'],
  'smyrnatools.com': ['#0c100a', '#ffffff', '#ffffff', '#0c100a'],
  'southeastarbor.com': ['#0f1d19', '#faf8f2', '#d2621d', '#0b1512'],
  'tiretracker.app': ['#f4f2ee', '#201f1e', '#201f1e', '#f4f2ee'],
}

// The site's own navy, for a client added before its colours are sampled.
const PLAIN = ['#071a3d', '#ffffff', '#ffffff', '#071a3d']

/** The colours of a client's site, by the entry in `PORTFOLIO_PROJECTS`. */
export function clientLook(project) {
  const [ground, ink, accent, onAccent] = LOOKS[project.displayUrl] ?? PLAIN
  return { ground, ink, accent, onAccent }
}
