import { useCallback, useState } from 'react'
import { useCaptureLadder } from '@utils/mockups/CaptureLadderUtility'

const BOX = {
  desktop: { width: '1200', height: '750' },
  phone: { width: '390', height: '844' },
}

// Drawn when every source has failed, so the device frame is never left empty.
// The ratio is set on the element because some call sites pass no shape class.
function CapturePlate({ project, device, className }) {
  const box = BOX[device]
  return (
    <div
      className={`bg-surface-1 flex flex-col items-center justify-center gap-2 ${className}`}
      style={{ aspectRatio: `${box.width} / ${box.height}` }}
    >
      <span
        aria-hidden="true"
        className="display-4 font-semibold leading-none tracking-tightest text-[color:var(--ink-ghost)]"
      >
        {project.name.trim().charAt(0).toUpperCase()}
      </span>
      <p className="section-label-sm text-ink-faint">{project.displayUrl}</p>
    </div>
  )
}

/**
 * A client's capture on a lit plane, loaded through captureLadder with a lettered plate as the last fallback.
 * @param {object} props
 * @param {object} props.project - The portfolio entry whose capture it is.
 * @param {'desktop' | 'phone'} props.device - Which of its captures.
 * @param {string} props.alt
 * @param {string} props.className
 * @param {boolean} [props.eager] Fetch with the page instead of on scroll, for first-screen captures.
 */
export default function CaptureShot({ project, device, alt, className, eager = false }) {
  const { attempt, source, loaded, image } = useCaptureLadder(project, device)

  // Set on the first failure so the image goes transparent and the browser's broken-image mark never shows.
  // Never set up front: the first request often finishes before hydration, and waiting would delay the largest paint.
  const [met, setMet] = useState(false)

  // Catches images that failed before React attached handlers, since their error event already fired.
  const { ref: climb, onError: give } = image
  const readSettledImage = useCallback(
    node => {
      if (node && node.complete && node.naturalWidth === 0) setMet(true)
      climb(node)
    },
    [climb]
  )

  if (!source) return <CapturePlate project={project} device={device} className={className} />

  return (
    <img
      key={attempt}
      {...image}
      ref={readSettledImage}
      onError={event => {
        setMet(true)
        give(event)
      }}
      alt={alt}
      width={BOX[device].width}
      height={BOX[device].height}
      loading={eager ? 'eager' : 'lazy'}
      className={`${loaded || !met ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  )
}
