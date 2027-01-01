import { EXAMPLES } from '../../constants/towns-and-trades/TradeExampleConstants.js'

/** The made-up site for a trade, by its page's slug. */
export function exampleFor(slug) {
  return EXAMPLES[slug]
}
