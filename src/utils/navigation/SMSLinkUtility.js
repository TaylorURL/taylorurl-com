import { COMPANY_PHONE_HREF } from '@constants/navigation/NavigationConstants'

const SMS = COMPANY_PHONE_HREF.replace('tel:', 'sms:')

/** A link that opens a text to the studio with `body` already written. */
export const smsLink = body => `${SMS}?&body=${encodeURIComponent(body)}`
