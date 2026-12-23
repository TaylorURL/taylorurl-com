import { COMPANY_PHONE, COMPANY_PHONE_HREF } from '@constants/navigation/NavigationConstants'
import { ActionLink } from './ActionLink'

/** The phone number. `place` is the name the tap is counted under. */
export function CallLink({ place, kind = 'text', children = COMPANY_PHONE }) {
  return (
    <ActionLink href={COMPANY_PHONE_HREF} kind={kind} data-call-place={place}>
      {children}
    </ActionLink>
  )
}
