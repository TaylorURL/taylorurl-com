import { SUPPORT_EMAIL } from '@constants/navigation/NavigationConstants'
import { Panel } from '../../../../components/console/Panel'

/** Shown in place of the figures to a client with no site linked to the account. */
export function UnassignedNotice() {
  return (
    <Panel title="Your Sites">
      <p className="console-none">
        No sites are linked to this account yet.{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="console-link">
          Ask us to connect yours
        </a>{' '}
        and its figures appear here.
      </p>
    </Panel>
  )
}
