import { Outlet } from 'react-router-dom'
import { SessionContext, useSessionState } from '@hooks/sessions/useSession'

/**
 * Holds one shared copy of the account for routes that need it, so guards never disagree and loop
 * sign-in. Kept off marketing pages to keep the ~58kB auth client out of them.
 */
export default function SessionScope() {
  const value = useSessionState()
  return (
    <SessionContext.Provider value={value}>
      <Outlet />
    </SessionContext.Provider>
  )
}
