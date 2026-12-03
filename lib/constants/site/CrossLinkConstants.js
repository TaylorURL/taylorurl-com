/**
 * Links from one site to the other, kept as data so `CrossLinkConstants.test.js` can
 * test each against the serving site's routes. Data only, no imports: the
 * browser, `vite.config.js` and bare-node checks all load this file.
 * `site` is the site that serves `path`; the origin comes from `SITE.siblingOrigin`.
 */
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
