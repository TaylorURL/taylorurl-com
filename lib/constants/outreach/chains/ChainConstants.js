// Adding a chain needs only a file beside these and a line here; the registry
// and console derive everything else.
import introduction from './IntroductionChainConstants.js'
import lawsuit from './LawsuitChainConstants.js'
import preview from './PreviewChainConstants.js'
import newBusiness from './NewBusinessChainConstants.js'
import { TRIGGERED } from './TriggeredChainConstants.js'

// Order sets the console's letter order; append new chains, never insert.
export const CHAINS = Object.freeze([introduction, lawsuit, preview, newBusiness, ...TRIGGERED])

export { introduction, lawsuit, preview, newBusiness, TRIGGERED }
