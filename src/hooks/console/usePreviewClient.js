import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { browserStore } from '@utils/storage/StorageUtility'

// Lets an admin see the console as a client sees it. Nothing here fetches, and the session stays the admin's.

// Same string on purpose: leaving sweeps the flag and every sample record written under the prefix.
const FLAG_KEY = 'taylorurl_console_preview'
const PREVIEW_PREFIX = 'taylorurl_console_preview'

const FLAG = 'preview'
const FLAG_ON = 'client'

// Session storage, not local: a preview must not survive into a later visit or another tab.
function store() {
  return browserStore('sessionStorage')
}

function heldPreview() {
  const held = store()
  if (!held) return false
  try {
    return held.getItem(FLAG_KEY) === 'on'
  } catch {
    return false
  }
}

function holdPreview() {
  const held = store()
  if (!held) return
  try {
    held.setItem(FLAG_KEY, 'on')
  } catch {
    // A full or refused store costs the preview and nothing else.
  }
}

// Keys are enumerated by prefix, so sample records this file does not know of are cleared too.
function dropPreview() {
  const held = store()
  if (!held) return
  try {
    const doomed = []
    for (let at = 0; at < held.length; at += 1) {
      const key = held.key(at)
      if (key && key.startsWith(PREVIEW_PREFIX)) doomed.push(key)
    }
    for (const key of doomed) held.removeItem(key)
  } catch {
    // A store that cannot be read never entered a preview.
  }
}

/**
 * Whether the console is drawing for a client, and the ways in and out.
 * Takes the account's real role, so the preview strip can still offer a way back.
 * @param {string|undefined} signedInRole the role on the account, undefined while still loading
 * @returns {{preview: boolean, enterPreview: () => void, leavePreview: () => void}}
 */
export function usePreviewClient(signedInRole) {
  const location = useLocation()
  const navigate = useNavigate()
  const [held, setHeld] = useState(heldPreview)

  // Read once on first render and acted on only after the role arrives.
  const asked = useRef(new URLSearchParams(location.search).get(FLAG) === FLAG_ON)

  useEffect(() => {
    if (!asked.current || signedInRole === undefined) return
    asked.current = false
    if (signedInRole === 'admin') {
      holdPreview()
      setHeld(true)
    }
    // Removed from the address so a pasted link does not carry it.
    const params = new URLSearchParams(location.search)
    params.delete(FLAG)
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: true })
  }, [signedInRole, location.pathname, location.search, navigate])

  useEffect(() => {
    if (!held || signedInRole === undefined || signedInRole === 'admin') return
    dropPreview()
    setHeld(false)
  }, [held, signedInRole])

  // On while the role loads, so an admin's reload does not flash the studio menu.
  const preview = held && (signedInRole === 'admin' || signedInRole === undefined)

  // No navigation: the console already routes a client with an unfinished build.
  const enterPreview = useCallback(() => {
    holdPreview()
    setHeld(true)
  }, [])

  // Goes to /console: the client-only pages are empty for an admin.
  const leavePreview = useCallback(() => {
    dropPreview()
    setHeld(false)
    navigate('/console', { replace: true })
  }, [navigate])

  return { preview, enterPreview, leavePreview }
}

export const SAMPLE_BUSINESS = 'Bellview Plumbing'
