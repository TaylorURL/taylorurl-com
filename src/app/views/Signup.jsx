import { useEffect, useRef, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import ConsoleShell from '@components/ConsoleShell'
import Seo from '@components/Seo'
import Waiting from '@components/Waiting'
import { useDeferredWait } from '@hooks/useDeferredWait'
import { useSession } from '@hooks/useSession'
import { paidEmail } from '@data/checkoutSession'
import AuthShell, { Field } from './auth/AuthShell'
import { nextScreen } from './auth/lib/screen'

const STATUS_ID = 'signup-status'

/*
 * The two accounts this screen makes, and what each of them is for.
 *
 * Most people arrive here to read the figures for a site that already exists.
 * A buyer arrives straight off a payment, and for them the account is not a way
 * into a report but the only way back to the build they have just paid for: the
 * project is waiting under the address they paid with, and picking a password
 * is what claims it. Told the wrong one of those, a buyer reads a screen about
 * traffic on a site that does not exist yet and reasonably wonders what they
 * have bought.
 */
const ARRIVALS = {
  bought: {
    title: 'Pick a Password',
    blurb: 'Your payment landed. Pick a password and your build opens.',
    seo: 'Claim the build you have paid for.',
  },
  plain: {
    title: 'Sign Up',
    blurb: 'Create an account to see the traffic figures for your site.',
    seo: 'Create a TaylorURL account to open the console for your site.',
  },
}
// Supabase refuses anything shorter, and finding that out from the server after
// filling the form in is a worse way to learn it.
const MIN_PASSWORD = 6

export default function Signup() {
  const { session, checking, busy, error, signUp } = useSession()
  const [query] = useSearchParams()
  const bought = query.get('bought') === '1'
  const arrival = bought ? ARRIVALS.bought : ARRIVALS.plain
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [local, setLocal] = useState(null)
  // Set when the account was made but no session came back, which means
  // Supabase is holding it until the address is confirmed.
  const [confirming, setConfirming] = useState(false)
  // Whether a form has been on screen yet, which is what decides between
  // holding the one already there and drawing a placeholder in place of one
  // that never was.
  const drawn = useRef(false)

  // The address the payment was made with, which is the address the build is
  // waiting under. Filled in rather than merely suggested, because the whole
  // failure this prevents is somebody typing a different one out of habit and
  // landing in a console with no build in it.
  //
  // Nothing is said when the lookup fails. The buyer can still type an address
  // and still get an account, and a red line about a session id is a worry
  // about our plumbing handed to somebody who just paid.
  const session_id = query.get('session_id')
  const touched = useRef(false)
  useEffect(() => {
    if (!session_id) return undefined
    let alive = true
    paidEmail(session_id).then(found => {
      if (alive && found && !touched.current) setEmail(found)
    })
    return () => {
      alive = false
    }
  }, [session_id])

  // The account is still being read back.
  const settling = checking && Boolean(session)
  const wait = useDeferredWait(settling && !drawn.current)

  const submit = async () => {
    if (password.length < MIN_PASSWORD) {
      setLocal(`Use at least ${MIN_PASSWORD} characters for the password.`)
      return
    }
    setLocal(null)
    const made = await signUp(email.trim(), password, fullName.trim())
    if (made.confirming) setConfirming(true)
  }

  const shown = local || error

  const leaving = !checking && Boolean(session)

  // Which of the two screens is up, and it stops moving once the account is in
  // hand: what is left then is a page being left, and the transition above
  // fades away whatever this last drew.
  const screen = useRef('password')
  screen.current = nextScreen(screen.current, {
    leaving,
    waiting: wait.blocked,
    pending: false,
  })
  if (screen.current !== 'wait') drawn.current = true

  // Leaving is declared in the render that finds the account in hand rather
  // than run from an effect afterwards. An effect lets this screen paint once
  // more first, and the transition carries that paint across as the page being
  // left.
  const exit = leaving ? <Navigate to="/console" replace /> : null

  // An account read back from storage has chosen no screen yet, and a form is
  // the wrong guess for somebody already signed in.
  if (screen.current === 'wait') {
    return (
      <>
        {exit}
        <Seo
          title="Sign Up"
          description="Create a TaylorURL account to open the TaylorURL console."
          path="/signup"
          noIndex
        />
        <ConsoleShell>
          <Waiting visible={wait.visible} label="Checking session" />
        </ConsoleShell>
      </>
    )
  }

  // The account exists and the next step is in an inbox. Said plainly and with
  // the address repeated back, because the one thing a person needs here is to
  // know which of their addresses to go and look in - and because the screen
  // this replaces said nothing at all and simply un-greyed its button.
  if (confirming) {
    return (
      <>
        <Seo title="Confirm Your Email" description={arrival.seo} path="/signup" noIndex />
        <AuthShell
          title="Check Your Email"
          blurb={
            bought
              ? `Your account is made. Confirm ${email.trim()} and your build opens.`
              : `Your account is made. Confirm ${email.trim()} to finish.`
          }
          statusId={STATUS_ID}
          formName="sign-up-sent"
          alternative={{ to: '/login', lead: 'Already confirmed?', label: 'Log in' }}
        >
          <p className="auth-note">
            The link lands within a minute or two. If nothing arrives, check the spam folder before
            trying again - a second signup on the same address will not send a second link.
          </p>
        </AuthShell>
      </>
    )
  }

  return (
    <>
      {exit}
      <Seo title={arrival.title} description={arrival.seo} path="/signup" noIndex />
      <AuthShell
        title={arrival.title}
        blurb={arrival.blurb}
        statusId={STATUS_ID}
        formName="sign-up"
        error={shown}
        busy={busy || settling}
        submitLabel="Sign Up"
        busyLabel="Creating Account"
        onSubmit={submit}
        alternative={{ to: '/login', lead: 'Already have an account?', label: 'Log in' }}
      >
        <Field
          id="signup-name"
          label="Name"
          type="text"
          value={fullName}
          onChange={setFullName}
          autoComplete="name"
          autoFocus
          describedBy={STATUS_ID}
        />
        <Field
          id="signup-email"
          label="Email"
          type="email"
          value={email}
          onChange={value => {
            // Once somebody has typed here the lookup stops being help and
            // starts being an argument, so it stands down for good.
            touched.current = true
            setEmail(value)
          }}
          autoComplete="username"
          invalid={Boolean(shown)}
          describedBy={STATUS_ID}
        />
        <Field
          id="signup-password"
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          invalid={Boolean(shown)}
          describedBy={STATUS_ID}
        />
      </AuthShell>
    </>
  )
}
