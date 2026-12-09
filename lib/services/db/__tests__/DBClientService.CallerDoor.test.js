// Only the admin passes the admin door: every other role and forged tokens are refused.

import * as clientsModule from '../DBClientService.js'
import { cases, check, finish, same } from '../../../../scripts/harness/checks.js'
import { token } from '../../../../scripts/auth/token-fixture.js'

const { authorizeAdmin } = clientsModule

const ADMIN = 'account-admin'
const STAFF = 'account-staff'
const CLIENT = 'account-client'

/** A stand-in for the two clients, holding whichever roles a case needs. */
function door({ roles = {}, verifies = null } = {}) {
  return {
    verifier: {
      auth: {
        getUser: async () =>
          verifies
            ? { data: { user: { id: verifies, email: `${verifies}@taylorurl.com` } }, error: null }
            : { data: { user: null }, error: new Error('no session') },
      },
    },
    db: {
      from: () => ({
        select: () => ({
          eq: (_column, id) => ({
            maybeSingle: async () => {
              const held = roles[id]
              if (held instanceof Error) return { data: null, error: held }
              return { data: held ? { role: held } : null, error: null }
            },
          }),
        }),
      }),
    },
  }
}

check('the owner is let through', async () => {
  const account = await authorizeAdmin(
    door({ roles: { [ADMIN]: 'admin' }, verifies: ADMIN }),
    token(ADMIN)
  )
  same(account.status, undefined, 'no refusal')
  same(account.userId, ADMIN, 'let through')
})

check('a representative account is refused', async () => {
  const answer = await authorizeAdmin(
    door({ roles: { [STAFF]: 'staff' }, verifies: STAFF }),
    token(STAFF)
  )
  same(answer.status, 403, 'refused')
  same(answer.userId, undefined, 'no account handed back')
})

check('a client is refused', async () => {
  const clients = door({ roles: { [CLIENT]: 'client' }, verifies: CLIENT })
  same((await authorizeAdmin(clients, token(CLIENT))).status, 403, 'refused')
})

check('an account with no profile row is refused', async () => {
  const clients = door({ roles: {}, verifies: CLIENT })
  same((await authorizeAdmin(clients, token(CLIENT))).status, 403, 'refused')
})

check('a forged token naming the owner is refused', async () => {
  const answer = await authorizeAdmin(
    door({ roles: { [ADMIN]: 'admin' }, verifies: null }),
    token(ADMIN)
  )
  same(answer.status, 401, 'refused')
})

check('a role that would not read is never a yes', async () => {
  const clients = door({ roles: { [ADMIN]: new Error('policy') }, verifies: ADMIN })
  same((await authorizeAdmin(clients, token(ADMIN))).status, 500, 'unknown is not admin')
})

check('the wider caller door is gone', () => {
  same(
    'authorizeCaller' in clientsModule,
    false,
    'lib/services/db/DBClientService.js still exports it'
  )
})

const passed = await finish({ listed: true })
console.log(`admin door: ${passed}/${cases.length} passed`)
