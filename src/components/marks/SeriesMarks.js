import {
  MarkFind,
  MarkGauge,
  MarkLedger,
  MarkPage,
  MarkRule,
  MarkTrade,
} from '@components/marks/Marks'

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
