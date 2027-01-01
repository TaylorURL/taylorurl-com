import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { dropPreview, heldPreview, holdPreview } from '@services/console/ConsoleStorageService'

// Lets an admin see the console as a client sees it. Nothing here fetches, and the session stays the admin's.

const FLAG = 'preview'
const FLAG_ON = 'client'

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

  const enterPreview = useCallback(() => {
    holdPreview()
    setHeld(true)
  }, [])

  const leavePreview = useCallback(() => {
    dropPreview()
    setHeld(false)
    navigate('/console', { replace: true })
  }, [navigate])

  return { preview, enterPreview, leavePreview }
}
