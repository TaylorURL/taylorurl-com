import { Phone } from 'lucide-react'
import { COMPANY_PHONE, COMPANY_PHONE_HREF } from '@constants/navigation/NavigationConstants'

/** The phone number beside a button, with its icon. `place` is the name the tap is counted under. */
export function PhoneLink({ place }) {
  return (
    <a href={COMPANY_PHONE_HREF} className="tu-tel" data-call-place={place}>
      <Phone strokeWidth={2} aria-hidden="true" />
      {COMPANY_PHONE}
    </a>
  )
}
