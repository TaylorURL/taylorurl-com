import { ClientShot } from '@components/site/ClientShot'
import { portfolioPreviewSrc } from '@constants/portfolio/PortfolioConstants'
import { retryImage } from '@utils/loading/RetryImageUtility'
import { cropOf } from '@constants/portfolio/WalkConstants'
import './SitePicture.css'

const SIZES = { phone: { width: 375, height: 812 }, desktop: { width: 1200, height: 750 } }

// The shared retry re-asks for the img's own address, and a phone draws the source instead. So on a
// phone the img's handler is held back and the same retry is run on the source.
function retrySource(event) {
  const image = event.target
  const source = event.currentTarget.querySelector('source')
  if (!source || !window.matchMedia(source.media).matches) return
  event.stopPropagation()
  retryImage({
    currentTarget: {
      get src() {
        return source.srcset
      },
      set src(address) {
        source.srcset = address
      },
      getAttribute: name => (name === 'srcset' ? null : image.getAttribute(name)),
      setAttribute: (name, value) => image.setAttribute(name, value),
      removeAttribute: name => image.removeAttribute(name),
    },
  })
}

/**
 * A client's site as the reader's own screen would get it: the phone capture on a phone, the
 * desktop one on anything bigger.
 *
 * @param {object} props
 * @param {object} props.project An entry from `PORTFOLIO_PROJECTS`.
 * @param {'desktop' | 'phone'} [props.wide] The capture shown from 760px up.
 * @param {'desktop' | 'phone'} [props.small] The capture shown below that.
 */
export function SitePicture({ project, wide = 'desktop', small = 'phone', eager, sizes }) {
  return (
    <picture className={`tu-site ${cropOf(project)}`.trim()} onErrorCapture={retrySource}>
      {wide !== small && (
        <source
          media="(max-width: 759px)"
          srcSet={portfolioPreviewSrc(project, small)}
          {...SIZES[small]}
        />
      )}
      <ClientShot project={project} shape={wide} eager={eager} sizes={sizes} />
    </picture>
  )
}
