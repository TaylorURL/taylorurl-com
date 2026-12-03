import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import ConsoleShell from '@components/accounts/ConsoleShell'
import SEO from '@components/seo/SEO'
import Waiting from '@components/app-shell/Waiting'
import { useDeferredWait } from '@hooks/chrome/useDeferredWait'
import { useSession } from '@hooks/sessions/useSession'
import { supabase } from '@services/supabase/SupabaseService'
import { claimCheckout } from '@services/checkout/CheckoutClaimService'
import { BUTTONS } from '@constants/kit/KitStyleConstants'
import AuthShell from './parts/AuthShell'
import { welcomeScreen } from '../../utils/auth/AuthScreenUtility'

// The session id stays in the address so a refresh can still find the buyer's address.
// A failed key is not shown as an error: the build is paid for either way, so the screen points to setting a password.

export default function WelcomeView() {
  const { session, email: signedInAs, checking } = useSession()
  const [query] = useSearchParams()
  const navigate = useNavigate()
  // Nothing is drawn until this loads, so the heading never rewrites itself.
  const [buyer, setBuyer] = useState(null)
  const [settled, setSettled] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  // The key works only once, so claim it once per visit.
  const claimed = useRef(false)

  useEffect(() => {
    if (claimed.current) return
    claimed.current = true

    const id = query.get('session_id')
    const key = query.get('claim')

    claimCheckout(id, key).then(async found => {
      if (found) setBuyer(found)
      // Remove the used key from the address bar so it isn't kept in history or screenshots.
      if (key) {
        navigate(id ? `/welcome?session_id=${encodeURIComponent(id)}` : '/welcome', {
          replace: true,
        })
      }
      if (found?.token) {
        const { error } = await supabase.auth.verifyOtp({
          token_hash: found.token,
          type: found.type || 'magiclink',
        })
        if (!error) setSignedIn(true)
      }
      setSettled(true)
    })
  }, [navigate, query])

  // A repeat buyer already signed in goes to the console, whatever happened with the key.
  const alreadyTheirs = Boolean(
    buyer?.email && signedInAs && buyer.email.toLowerCase() === signedInAs.toLowerCase()
  )

  const leaving = !checking && Boolean(session) && (signedIn || alreadyTheirs)
  const screen = welcomeScreen({ settled, signedIn: signedIn || alreadyTheirs, leaving })
  const wait = useDeferredWait(screen === 'wait' && !leaving)

  // Redirect during render, not in an effect: an effect paints this screen once more during the fade.

  const exit = leaving ? <Navigate to="/console" replace /> : null

  if (screen === 'wait') {
    return (
      <>
        {exit}
        <SEO
          title="Your Build Is Open"
          description="Open the TaylorURL console for the build you have just paid for."
          path="/welcome"
          noIndex
        />
        <ConsoleShell>
          <Waiting visible={wait.visible} label="Opening your build" />
        </ConsoleShell>
      </>
    )
  }

  const address = buyer?.email
  const passwordHref = address
    ? `/forgot-password?email=${encodeURIComponent(address)}`
    : '/forgot-password'

  return (
    <>
      <SEO
        title="Set a Password"
        description="Set a password on the account holding the build you have paid for."
        path="/welcome"
        noIndex
      />
      <AuthShell
        title="Set a password."
        blurb={
          address
            ? `Your build is open on ${address}. Set a password on that address and your console opens.`
            : 'Your build is open on the address you paid with. Set a password on that address and your console opens.'
        }
        formName="welcome"
        bought
        business={buyer?.business}
        alternative={{ to: '/login', lead: 'Already have a password?', label: 'Sign In' }}
      >
        <Link to={passwordHref} className={`${BUTTONS.primary} w-full`}>
          Set a Password
        </Link>
      </AuthShell>
    </>
  )
}
