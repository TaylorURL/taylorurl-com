import { START_LINK } from '@constants/navigation/NavigationConstants'
import { ActionLink } from '@components/site/ActionLink'
import { CallLink } from '@components/site/CallLink'

/** What the top of every service page asks for. */
export default function ServiceActions() {
  return (
    <>
      <ActionLink to={START_LINK.to}>{START_LINK.label}</ActionLink>
      <CallLink place="intro" />
    </>
  )
}
