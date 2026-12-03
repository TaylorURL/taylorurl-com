import { MarkFind } from '@components/marks/MarkFind'
import { MarkGauge } from '@components/marks/MarkGauge'
import { MarkLedger } from '@components/marks/MarkLedger'
import { MarkPage } from '@components/marks/MarkPage'
import { MarkRule } from '@components/marks/MarkRule'
import { MarkTrade } from '@components/marks/MarkTrade'

// Series data names its mark as a string so plain Node can read it; this maps names to drawings.
// Its own file because a component file that exports a constant loses fast refresh.
export const SERIES_MARKS = {
  find: MarkFind,
  gauge: MarkGauge,
  rule: MarkRule,
  page: MarkPage,
  ledger: MarkLedger,
  trade: MarkTrade,
}
