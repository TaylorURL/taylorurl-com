import { useEffect, useState } from 'react'
import { Mail } from 'lucide-react'
import { MarkFacebook } from '@components/marks/MarkFacebook'
import { MarkLinkedIn } from '@components/marks/MarkLinkedIn'
import { MarkX } from '@components/marks/MarkX'
import { MarkLink } from '@components/marks/MarkLink'
import { MarkShare } from '@components/marks/MarkShare'
import { useToast } from '@hooks/chrome/useToast'
import { SITE_URL } from '@constants/seo/SEOConstants'

/**
 * Share links under an article. Plain links to share endpoints, so no social scripts load and
 * nothing tracks readers. Copy and the phone share sheet fall back to the links beside them.
 */

const TARGETS = [
  {
    key: 'facebook',
    label: 'Facebook',
    Mark: MarkFacebook,
    href: ({ url }) => `https://www.facebook.com/sharer/sharer.php?u=${url}`,
  },
  {
    key: 'x',
    label: 'X',
    Mark: MarkX,
    href: ({ url, title }) => `https://x.com/intent/post?url=${url}&text=${title}`,
  },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    Mark: MarkLinkedIn,
    href: ({ url }) => `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
  },
  {
    key: 'email',
    label: 'Email',
    Mark: Mail,
    href: ({ url, title }) => `mailto:?subject=${title}&body=${url}`,
  },
]

// On a phone the labels are hidden, so the pill is kept square instead of shrinking to the icon.
const BUTTON =
  'inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-full bg-white/[0.06] px-3.5 text-[14px] font-medium text-ink-soft transition-colors duration-150 hover:bg-white/[0.11] hover:text-ink'

/**
 * @param {{ title: string, path: string }} props - The article's title and its
 *   site-relative path, which together make the address that gets shared.
 */
export default function ShareBar({ title, path }) {
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  // Checked after mount: the prerendered HTML has no navigator, and a button added in render would break hydration.
  const [canShareNatively, setCanShareNatively] = useState(false)

  useEffect(() => {
    setCanShareNatively(typeof navigator.share === 'function')
  }, [])

  const shareUrl = `${SITE_URL}${path}`
  const encoded = { url: encodeURIComponent(shareUrl), title: encodeURIComponent(title) }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      toast('Link copied.', 'success')
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast('Could not copy the link. Select the address bar instead.', 'error')
    }
  }

  const shareNatively = async () => {
    try {
      await navigator.share({ title, url: shareUrl })
    } catch {
      // A share sheet the reader closed is not a failure worth reporting.
    }
  }

  const label = 'hidden sm:inline'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-2 text-[14px] text-ink-mute">Share</span>

      {TARGETS.map(target => (
        <a
          key={target.key}
          href={target.href(encoded)}
          target="_blank"
          rel="noopener noreferrer"
          className={BUTTON}
          aria-label={`Share on ${target.label}`}
        >
          <target.Mark className="h-3.5 w-3.5" aria-hidden="true" />
          <span className={label}>{target.label}</span>
        </a>
      ))}

      <button type="button" onClick={copyLink} className={BUTTON} aria-label="Copy link">
        <MarkLink className="h-3.5 w-3.5" />
        <span className={label}>{copied ? 'Copied' : 'Copy Link'}</span>
      </button>

      {canShareNatively && (
        <button type="button" onClick={shareNatively} className={BUTTON} aria-label="Share">
          <MarkShare className="h-3.5 w-3.5" />
          <span className={label}>More</span>
        </button>
      )}
    </div>
  )
}
