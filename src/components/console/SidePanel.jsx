import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { SkeletonBar } from './SkeletonBar'

// Portaled to the body because the console frame is isolated and its z-index cannot rise past
// outside chrome; `data-theme` goes along since the portal leaves the themed shell.
export function SidePanel({ open, title, aside, note, onClose, children, loading }) {
  const closer = useRef(null)

  // Depends on `open` only: adding onClose would send focus back to the opener on every re-render.
  useEffect(() => {
    if (!open) return undefined
    const opener = document.activeElement
    closer.current?.focus()
    return () => {
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const key = event => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      data-theme="console"
      className="console-side"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="console-side-card">
        <header>
          <div className="grid min-w-0 gap-0.5">
            <h2>{title}</h2>
            {loading ? (
              <p>
                <SkeletonBar className="w-20" />
              </p>
            ) : (
              aside && <p>{aside}</p>
            )}
            {note && <p className="console-card-note">{note}</p>}
          </div>
          <button type="button" ref={closer} aria-label="Close" onClick={onClose}>
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>
        <div className="console-side-body">{children}</div>
      </div>
    </div>,
    document.body
  )
}
