import {
  MarkAt,
  MarkChip,
  MarkCycle,
  MarkDevice,
  MarkFind,
  MarkFrame,
  MarkGuard,
  MarkPanel,
  MarkRefit,
  MarkScreen,
  MarkTarget,
} from '@components/marks/Marks'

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
