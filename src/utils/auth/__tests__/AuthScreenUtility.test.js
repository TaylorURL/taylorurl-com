// Once sign-in is finished, the screen must hold: the page transition fades whatever was last
// drawn, so a change on the way out flashes the sign-in form.

import { nextScreen, welcomeScreen } from '../AuthScreenUtility.js'
import { cases, check, finish, same } from '../../../../scripts/harness/CheckRunnerService.js'

function walk(states, start = 'password') {
  let screen = start
  return states.map(state => {
    screen = nextScreen(screen, state)
    return screen
  })
}

const SIGNED_OUT = { leaving: false, waiting: false, pending: false }
const SETTLING = { leaving: false, waiting: false, pending: false }
const OWES_CODE = { leaving: false, waiting: false, pending: true }
const DONE = { leaving: true, waiting: false, pending: false }
const READING = { leaving: false, waiting: true, pending: false }

check('a signed-out visitor meets the form', () => {
  same(nextScreen('password', SIGNED_OUT), 'password', 'screen')
})

check('an account owing a code is asked for one', () => {
  same(nextScreen('password', OWES_CODE), 'code', 'screen')
})

check('an account still being read back waits', () => {
  same(nextScreen('password', READING), 'wait', 'screen')
})

check('a code accepted leaves on the code screen', () => {
  // The screen that fades away must be the code screen, not the form behind it.
  const drawn = walk([SIGNED_OUT, SETTLING, OWES_CODE, DONE])
  same(drawn.join(' '), 'password password code code', 'the screens drawn')
})

check('a sign-in with no factor leaves on the form', () => {
  const drawn = walk([SIGNED_OUT, SETTLING, DONE])
  same(drawn.join(' '), 'password password password', 'the screens drawn')
})

check('arriving already signed in leaves on the placeholder', () => {
  // Falling back to the form here would show sign-in to someone already signed in.
  const drawn = walk([READING, DONE])
  same(drawn.join(' '), 'wait wait', 'the screens drawn')
})

check('leaving holds every screen, whatever else changes under it', () => {
  for (const start of ['wait', 'code', 'password']) {
    for (const waiting of [true, false]) {
      for (const pending of [true, false]) {
        same(nextScreen(start, { leaving: true, waiting, pending }), start, `held from ${start}`)
      }
    }
  }
})

check('leaving never draws nothing', () => {
  const drawn = walk([OWES_CODE, DONE])
  same(Boolean(drawn[1]), true, 'a screen is drawn on the way out')
})

const CLAIMING = { settled: false, signedIn: false, leaving: false }
const REDEEMED = { settled: false, signedIn: true, leaving: false }
const READING_BACK = { settled: true, signedIn: true, leaving: false }
const IN_HAND = { settled: true, signedIn: true, leaving: true }
const NO_WAY_IN = { settled: true, signedIn: false, leaving: false }

check('a buyer waits while the key is being spent', () => {
  same(welcomeScreen(CLAIMING), 'wait', 'screen')
})

check('a buyer signed in waits rather than being offered a password', () => {
  // The two middle steps are the gap: signed in, but the account is not read back yet.
  const drawn = [CLAIMING, REDEEMED, READING_BACK, IN_HAND].map(welcomeScreen)
  same(drawn.join(' '), 'wait wait wait wait', 'the screens drawn')
})

check('a key that opened nothing is what reaches the second screen', () => {
  same(welcomeScreen(NO_WAY_IN), 'password', 'screen')
})

const passed = await finish({ listed: true })
console.log(`\n${passed}/${cases.length} passed`)
