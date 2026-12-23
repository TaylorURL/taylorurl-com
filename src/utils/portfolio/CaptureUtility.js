import { portfolioPreviewSrc } from '@constants/portfolio/PortfolioConstants'

// The captures that also come at twice the width, listed from `public/portfolio` by vite.config.js.
const SHARP = (import.meta.env.SHARP_CAPTURES ?? '').split(' ')

/** A client's desktop capture at both widths for `srcset`, or nothing when there is only one. */
export function sourcesOf(project) {
  const plain = portfolioPreviewSrc(project, 'desktop')
  const sharp = plain.replace('.webp', '-2x.webp')
  return SHARP.includes(sharp) ? `${plain} 1200w, ${sharp} 2400w` : undefined
}
