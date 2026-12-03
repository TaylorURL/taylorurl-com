import { MarkAt } from '@components/marks/MarkAt'
import { MarkChip } from '@components/marks/MarkChip'
import { MarkCycle } from '@components/marks/MarkCycle'
import { MarkDevice } from '@components/marks/MarkDevice'
import { MarkFind } from '@components/marks/MarkFind'
import { MarkFrame } from '@components/marks/MarkFrame'
import { MarkGuard } from '@components/marks/MarkGuard'
import { MarkPanel } from '@components/marks/MarkPanel'
import { MarkRefit } from '@components/marks/MarkRefit'
import { MarkScreen } from '@components/marks/MarkScreen'
import { MarkTarget } from '@components/marks/MarkTarget'

/**
 * Separate so the menu in the shell loads marks without the page copy, and keyed by slug because
 * ServiceConstants is read under plain node, where the `@components` alias does not resolve.
 */
export const SERVICE_MARKS = {
  'new-website': MarkFrame,
  redesign: MarkRefit,
  'online-tools': MarkPanel,
  care: MarkGuard,
  'business-email': MarkAt,
  'ad-tracking': MarkTarget,
  seo: MarkFind,
  'mobile-apps': MarkDevice,
  'desktop-apps': MarkScreen,
  automation: MarkCycle,
  'ai-integration': MarkChip,
}
