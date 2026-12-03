import { ArrowUpRight } from 'lucide-react'
import { CARD } from '@constants/kit/KitStyleConstants'
import { reviewSourceMark } from '@utils/reputation/ReviewSourceMarkUtility'
import { BBB_PROFILE_URL, bbbAccredited } from '@constants/reputation/BBBConstants'
import { reviewSource } from '@constants/reputation/ReviewConstants'

// Drawn only while the seal is held, so the claim cannot outlast the accreditation.
export function BBBAccredited({ className = '' }) {
  const network = reviewSource('bbb')
  const Mark = reviewSourceMark('bbb')
  if (!bbbAccredited() || !BBB_PROFILE_URL || !network) return null
  return (
    <a
      href={BBB_PROFILE_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${network.longLabel}: see the BBB profile`}
      className={`${CARD} group inline-flex min-h-[48px] items-center gap-3 py-2 pl-3 pr-4 text-[15px] font-medium text-ink transition-colors duration-150 hover:bg-ink/10 ${className}`.trim()}
    >
      {Mark && (
        <Mark
          className="h-6 w-6 shrink-0"
          style={{ color: 'var(--bbb-blue)' }}
          aria-hidden="true"
        />
      )}
      <span>{network.longLabel}</span>
      <ArrowUpRight
        className="h-4 w-4 shrink-0 text-ink-mute transition-colors duration-150 group-hover:text-ink"
        strokeWidth={2}
        aria-hidden="true"
      />
    </a>
  )
}
