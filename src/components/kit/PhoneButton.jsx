import { Phone } from 'lucide-react'
import { COMPANY_PHONE, COMPANY_PHONE_HREF } from '@constants/navigation/NavigationConstants'
import { BUTTONS } from '../../constants/kit/KitStyleConstants'

/** The phone number as the quieter pill. */
export function PhoneButton({ className = '', place, label }) {
  return (
    <a
      href={COMPANY_PHONE_HREF}
      className={`${BUTTONS.secondary} ${className}`.trim()}
      data-call-place={place}
    >
      <Phone className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
      <span className="wa-btn-label">{label || `Call ${COMPANY_PHONE}`}</span>
    </a>
  )
}
