import { portfolioPreviewSrc } from '@utils/portfolio/PortfolioUtility'
import { sourcesOf } from '@utils/portfolio/CaptureUtility'
import { retryable } from '@services/loading/RetryImageService'

/**
 * A client's live site.
 *
 * @param {object} props
 * @param {object} props.project An entry from `PORTFOLIO_PROJECTS`.
 * @param {'desktop' | 'phone'} [props.shape]
 * @param {boolean} [props.eager] For a picture in the first screen.
 * @param {string} [props.sizes] How wide it is drawn, as the `sizes` attribute takes it.
 */
export function ClientShot({ project, shape = 'desktop', eager = false, sizes = '100vw' }) {
  const phone = shape === 'phone'
  const srcSet = phone ? undefined : sourcesOf(project)
  return (
    <img
      src={portfolioPreviewSrc(project, shape)}
      srcSet={srcSet}
      sizes={srcSet && sizes}
      alt={`The ${project.name} website${phone ? ' on a phone' : ''}`}
      width={phone ? 375 : 1200}
      height={phone ? 812 : 750}
      loading={eager ? 'eager' : 'lazy'}
      decoding={eager ? 'sync' : 'async'}
      fetchPriority={eager ? 'high' : 'low'}
      className="tu-shot"
      {...retryable()}
    />
  )
}
