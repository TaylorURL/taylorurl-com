// Tooling only: nothing the browser loads may import this, or the top-level
// freeze makes Rollup ship both sites' records in both bundles.
import { taylorurl, taylorwebsite } from './SiteRegistryConstants.js'

export const SITES = Object.freeze({
  taylorurl: Object.freeze(taylorurl),
  taylorwebsite: Object.freeze(taylorwebsite),
})
