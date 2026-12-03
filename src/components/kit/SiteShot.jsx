import { portfolioPreviewSrc } from '@constants/portfolio/PortfolioConstants'
import { retryable } from '@utils/loading/RetryImageUtility'

/** A screenshot of a client's live site. */
export function SiteShot({ project, device = 'desktop', eager = false, className = '' }) {
  const box =
    device === 'phone' ? { width: '390', height: '844' } : { width: '1200', height: '750' }
  return (
    <img
      src={portfolioPreviewSrc(project, device)}
      alt={`The ${project.name} website${device === 'phone' ? ' on a phone' : ''}`}
      width={box.width}
      height={box.height}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : undefined}
      className={`block h-auto w-full bg-[var(--card)] object-cover object-top ${device === 'phone' ? 'aspect-[390/844]' : 'aspect-[16/10]'} ${className}`.trim()}
      {...retryable()}
    />
  )
}
