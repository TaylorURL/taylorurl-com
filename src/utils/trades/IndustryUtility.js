import { INDUSTRY_GROUPS } from '../../constants/towns-and-trades/IndustryConstants.js'

/**
 * The groups with their trade ids resolved against the trade data.
 *
 * @param {Array<{ id: string }>} trades The `TRADES` list from `@constants/towns-and-trades/TradeConstants`.
 * @returns {Array<object>} Each group with `trades` as the trade objects
 *   themselves. An id the trade data no longer carries drops out.
 */
export function groupsWith(trades) {
  return INDUSTRY_GROUPS.map(group => ({
    ...group,
    trades: group.trades.map(id => trades.find(trade => trade.id === id)).filter(Boolean),
  }))
}
