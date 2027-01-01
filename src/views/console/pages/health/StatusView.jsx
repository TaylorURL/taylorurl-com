import { useStatusFeed } from '@hooks/console/useStatusFeed'
import { bareDomain } from '@utils/domains/DomainUtility'
import { useConsole } from '@hooks/console/useConsole'
import { PageHead } from '../../../../components/console/PageHead'
import { StatusBoard } from '../../parts/StatusBoard'

// The status feed comes from the uptime monitor, never analytics: a site can be up with no
// visitors, or down with old traffic still showing.
export default function StatusView() {
  const { scopeName, scopePicker, publicOnly } = useConsole()
  return (
    <>
      <PageHead title={publicOnly ? 'System Status' : 'Status'}>{scopePicker}</PageHead>
      <StatusBoard feed={useStatusFeed()} scope={scopeName ? bareDomain(scopeName) : null} />
    </>
  )
}
