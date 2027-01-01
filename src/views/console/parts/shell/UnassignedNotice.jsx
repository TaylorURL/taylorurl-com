import { SUPPORT_EMAIL } from '@constants/navigation/NavigationConstants'
import { Panel } from '../../../../components/console/Panel'

/** Shown in place of the board to a client with no site linked to the account. */
export function UnassignedNotice() {
  return (
    <Panel title="Your Sites" color="blue">
      <p className="max-w-[40rem] text-[22px] font-semibold leading-snug tracking-tight">
        No sites are linked to this account yet. Ask us to connect yours and its visitors appear
        here.
      </p>
      <div className="console-actions">
        <a className="console-button is-large" href={`mailto:${SUPPORT_EMAIL}`}>
          Connect My Site
        </a>
      </div>
    </Panel>
  )
}
