import { START_LINK } from '@constants/navigation/NavigationConstants'
import { ActionLink } from '@components/site/ActionLink'
import { CallLink } from '@components/site/CallLink'
import { PhoneLink } from '@components/site/PhoneLink'
import { IS_SECOND_SITE } from '../../../../lib/constants/site/CurrentSiteConstants.js'

/** What the top of every service page asks for. */
export default function ServiceActions() {
  return (
    <>
      <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
      {IS_SECOND_SITE ? <CallLink place="intro" /> : <PhoneLink place="intro" />}
    </>
  )
}
