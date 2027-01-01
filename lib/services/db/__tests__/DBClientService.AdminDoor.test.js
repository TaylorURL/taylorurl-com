// The admin check reads the role in parallel with verifying the session. The role read uses the
// claimed id, which anyone can forge, so its result is dropped unless the verified account matches.

import { authorizeAdmin } from '../DBClientService.js'
import { cases, check, finish, same } from '../../../../scripts/harness/CheckRunnerService.js'
import { token } from '../../../../scripts/auth/TokenFixtureUtility.js'

const ADMIN = 'account-admin'
const STAFF = 'account-staff'
const CLIENT = 'account-client'

// Fake clients that record what was asked and in what order. `held` delays the verifier, so a
// read made meanwhile proves both requests went out together.
function door({ roles = {}, verifies = null, held = false } = {}) {
  const read = []
  let release = () => {}
  const waiting = new Promise(resolve => {
    release = resolve
  })
  const clients = {
    verifier: {
      auth: {
        async getUser() {
          if (held) await waiting
          if (!verifies) return { data: null, error: new Error('no session') }
          return {
            data: { user: { id: verifies, email: `${verifies}@taylorurl.com` } },
            error: null,
          }
        },
      },
    },
    db: {
      from() {
        const answer = { id: null }
        const builder = {
          select: () => builder,
          eq(_column, value) {
            answer.id = value
            read.push(value)
            return builder
          },
          maybeSingle: () => builder,
          then(resolve) {
            const role = roles[answer.id]
            if (role instanceof Error) return resolve({ data: null, error: role })
            return resolve({ data: role ? { role } : null, error: null })
          },
        }
        return builder
      },
    },
  }
  return { clients, read, release }
}

check('an admin is let through, and both reads went out before either answered', async () => {
  const { clients, read, release } = door({
    roles: { [ADMIN]: 'admin' },
    verifies: ADMIN,
    held: true,
  })
  const asking = authorizeAdmin(clients, token(ADMIN))
  await Promise.resolve()
  same(read.length, 1, 'the role read is out while the session is still unverified')
  release()
  const account = await asking
  same(account.userId, ADMIN, 'let through')
  same(account.status, undefined, 'no refusal')
  same(read.length, 1, 'the row read on the guess is the row used')
})

check('a token that merely names an admin is refused', async () => {
  // The forged token claims the admin's id, so the prefetched row says admin; it must not count.
  const { clients } = door({ roles: { [ADMIN]: 'admin' }, verifies: null })
  const answer = await authorizeAdmin(clients, token(ADMIN))
  same(answer.status, 401, 'refused')
  same(answer.userId, undefined, 'no account handed back')
})

check('a role read for somebody else is thrown away rather than counted', async () => {
  // The token names one account but another verifies, so the role is read again for the real one.
  const { clients, read } = door({
    roles: { [ADMIN]: 'admin', [CLIENT]: 'client' },
    verifies: CLIENT,
  })
  const answer = await authorizeAdmin(clients, token(ADMIN))
  same(answer.status, 403, 'refused as a client')
  same(read.join(','), `${ADMIN},${CLIENT}`, 'read again for whoever verified')
})

check('an account holding no admin role is refused', async () => {
  const { clients } = door({ roles: { [CLIENT]: 'client' }, verifies: CLIENT })
  same((await authorizeAdmin(clients, token(CLIENT))).status, 403, 'refused')
})

check('a staff account is refused', async () => {
  const { clients } = door({ roles: { [STAFF]: 'staff' }, verifies: STAFF })
  const answer = await authorizeAdmin(clients, token(STAFF))
  same(answer.status, 403, 'refused')
  same(answer.userId, undefined, 'no account handed back')
})

check('an account with no profile row at all sees nothing', async () => {
  const { clients } = door({ roles: {}, verifies: CLIENT })
  same((await authorizeAdmin(clients, token(CLIENT))).status, 403, 'refused')
})

check('a role that would not read is never a yes', async () => {
  const { clients } = door({ roles: { [ADMIN]: new Error('policy') }, verifies: ADMIN })
  same((await authorizeAdmin(clients, token(ADMIN))).status, 500, 'unknown is not admin')
})

check('a token stating nothing readable still gets its role read', async () => {
  // No `sub` means no prefetch; the checks run one after the other and the admin still gets in.
  const { clients, read } = door({ roles: { [ADMIN]: 'admin' }, verifies: ADMIN })
  const account = await authorizeAdmin(clients, 'Bearer not-a-jwt')
  same(account.userId, ADMIN, 'let through')
  same(read.join(','), ADMIN, 'read once, after verifying')
})

check('a request carrying no session touches the database at all', async () => {
  const { clients, read } = door({ roles: { [ADMIN]: 'admin' }, verifies: ADMIN })
  same((await authorizeAdmin(clients, '')).status, 401, 'refused')
  same(read.length, 0, 'nothing read for a request with no token')
})

const passed = await finish({ listed: true })
console.log(`\nadmin door: ${passed}/${cases.length} passed`)
