import { BIO_NAME } from '@lib/utils/mail/BioUtility.js'
import { retryable } from '@services/loading/RetryImageService'

/** The photograph's own proportions, which every size below keeps. */
const PHOTO = { width: 2000, height: 1092 }

/** The widths the photograph is saved at in `public/images`. */
const WIDTHS = [360, 720, 1440]

const SRC_SET = WIDTHS.map(width => `/images/trenton-taylor-photo-${width}.webp ${width}w`).join(
  ', '
)

/**
 * The owner's photograph, drawn whole with the retry ladder. `size` is its height.
 * Pass an empty `alt` when the name is beside it, so it is not read twice.
 */
export default function Portrait({ size = 80, alt = BIO_NAME, eager = false }) {
  const width = Math.round((size * PHOTO.width) / PHOTO.height)
  return (
    <img
      src={`/images/trenton-taylor-photo-${WIDTHS[1]}.webp`}
      srcSet={SRC_SET}
      sizes={`${width}px`}
      alt={alt}
      width={width}
      height={size}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      style={{ width, height: size }}
      className="border-hair-paper-strong shrink-0 rounded-md border object-cover"
      {...retryable()}
    />
  )
}
