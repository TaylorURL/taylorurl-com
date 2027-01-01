import { TRADES, PAYMENT_TOOL_IDS, TOOLS } from '../../constants/towns-and-trades/TradeConstants.js'

/**
 * @param {string | null} id Trade slug from `TRADES`.
 * @returns {object | null} The trade, or null when nothing is selected.
 */
export function tradeById(id) {
  return TRADES.find(trade => trade.id === id) || null
}

/**
 * The software shown for a trade: its own tools, then the payment processors, each listed once.
 * @param {object | null} trade Entry from `TRADES`.
 * @returns {Array<{ id: string, name: string, mark: Function }>} The tools, in drawing order.
 */
export function toolsForTrade(trade) {
  const ids = [...(trade?.tools || []), ...PAYMENT_TOOL_IDS]
  return [...new Set(ids)].map(id => ({ id, ...TOOLS[id] }))
}
