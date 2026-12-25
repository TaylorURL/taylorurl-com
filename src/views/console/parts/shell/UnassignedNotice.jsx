import { SUPPORT_EMAIL } from '@constants/navigation/NavigationConstants'
import { Panel } from '../../../../components/console/Panel'

/** Shown in place of the figures to a client with no site linked to the account. */
export function UnassignedNotice() {
  return (
    <Panel title="Your Sites">
      <p className="px-5 py-10 text-center text-[13px] text-paper-soft">
        No sites are linked to this account yet.{' '}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="text-accent hover:text-[color:var(--accent-hi)]"
        >
          Ask us to connect yours
        </a>{' '}
        and its figures appear here.
      </p>
    </Panel>
  )
}
