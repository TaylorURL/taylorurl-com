import {
  COMPANY_PHONE,
  COMPANY_PHONE_HREF,
  START_LINK,
} from '@constants/navigation/NavigationConstants'
import { smsLink } from '@utils/navigation/SMSLinkUtility'
import { ActionLink } from './ActionLink'
import { Band } from './Band'

/** The number, large, and the price form. A text opens with `text` already written. */
export function PhoneClosing({
  text,
  title = 'What do you sell?',
  lead = 'Tell me that and what you want more of. I’ll tell you what the site needs and what it costs.',
}) {
  return (
    <Band ground="blue" className="tu-closing" id="text-me">
      <div className="tu-closing-words">
        <h2>{title}</h2>
        <p>{lead}</p>
      </div>
      <div className="tu-closing-act">
        <a href={COMPANY_PHONE_HREF} className="tu-closing-tel" data-call-place="cta">
          {COMPANY_PHONE}
        </a>
        <p>
          Call or <a href={smsLink(text)}>text</a>. You usually hear back within the hour.
        </p>
        <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
      </div>
    </Band>
  )
}
