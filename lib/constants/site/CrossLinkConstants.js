// Links from one site to the other, kept as data so a test can check each against the other
// site's routes. No imports, because the browser, vite.config.js and node checks all load it.
export const CROSS_LINKS = [
  {
    key: 'sibling-home',
    site: 'taylorwebsite',
    path: '/',
    label: 'Taylor',
    summary: 'Software, tracking repair, and outbound, for companies anywhere.',
  },
  {
    key: 'sibling-home-back',
    site: 'taylorurl',
    path: '/',
    label: 'TaylorURL',
    summary: 'Custom websites for local businesses around Baytown and Houston.',
  },
]
