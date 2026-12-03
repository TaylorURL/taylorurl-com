import { retryable } from '@utils/loading/RetryImageUtility'
import { SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

// The image is a 384-unit square with the lettering across the middle, so it is cropped to the lettering.
export function Logo({ className = '' }) {
  return (
    <span className={`relative block h-[28px] w-[100px] overflow-hidden ${className}`.trim()}>
      <img
        src="/images/TaylorURL-Logo.webp"
        alt={SITE.logoAlt}
        width="384"
        height="384"
        fetchPriority="high"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[380%] w-auto max-w-none select-none"
        style={{ transform: 'translate(-50%, -53.5%)' }}
        draggable={false}
        {...retryable()}
      />
    </span>
  )
}
