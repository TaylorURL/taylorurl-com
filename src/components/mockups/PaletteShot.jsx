import { useCallback, useState } from 'react'
import { retryImage, RETRY_ATTEMPTS } from '@utils/loading/RetryImageUtility'

/**
 * Both palettes are drawn and CSS picks one by `data-theme`. Picking in React would leave
 * dark readers on the prerendered light shot, since hydration keeps that markup.
 *
 * @param {string} props.base - the light capture's path, without extension. The
 *   dark one is the same name with `-dark`, and the narrow cuts add the width.
 * @param {number} props.narrow - the width of the narrow cut, in pixels.
 */
export default function PaletteShot({ base, narrow, alt, width, height, sizes, className = '' }) {
  return ['light', 'dark'].map(palette => (
    <Shot
      key={palette}
      palette={palette}
      src={palette === 'dark' ? `${base}-dark` : base}
      narrow={narrow}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      className={className}
    />
  ))
}

/** One palette's shot. A failed <img> never refetches, so it climbs `retryImage`, then hides. */
function Shot({ palette, src, narrow, alt, width, height, sizes, className }) {
  const [lost, setLost] = useState(false)

  /* Also checked at mount: a prerendered image can fail before any handler exists. */
  const readSettledImage = useCallback(node => {
    if (!node || !node.complete || node.naturalWidth !== 0) return
    if (node.hasAttribute('data-retry')) retryImage({ currentTarget: node })
    else setLost(true)
  }, [])

  /* Gives up only when no retries remain, the same test index.html uses to report the fault. */
  function failed(event) {
    const recovering = Number(event.currentTarget.getAttribute('data-retry') || 0) > 0
    retryImage(event)
    if (!recovering) setLost(true)
  }

  if (lost) return null

  return (
    <img
      ref={readSettledImage}
      data-palette={palette}
      src={`${src}.webp`}
      srcSet={`${src}-${narrow}.webp ${narrow}w, ${src}.webp ${width}w`}
      sizes={sizes}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      data-retry={String(RETRY_ATTEMPTS)}
      onError={failed}
      className={`palette-shot ${className}`}
    />
  )
}
