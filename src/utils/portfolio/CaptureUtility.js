import { portfolioPreviewSrc } from '@utils/portfolio/PortfolioUtility'

// The captures that also come at twice the width and at a phone's, listed from `public/portfolio` by vite.config.js.
const SHARP = (import.meta.env.SHARP_CAPTURES ?? '').split(' ')

/** A client's desktop capture at every width for `srcset`, or nothing when there is only one. */
export function sourcesOf(project) {
  const plain = portfolioPreviewSrc(project, 'desktop')
  const sharp = plain.replace('.webp', '-2x.webp')
  const small = plain.replace('.webp', '-small.webp')
  return SHARP.includes(sharp) ? `${small} 800w, ${plain} 1200w, ${sharp} 2400w` : undefined
}
