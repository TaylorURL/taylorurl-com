import { useStatusFeed } from '@hooks/console/useStatusFeed'
import { bareDomain } from '@utils/domains/DomainUtility'
import { useConsole } from '../../../../context/console/ConsoleContext'
import { StatusBoard } from '../../parts/StatusBoard'

// The status feed comes from the uptime monitor, never analytics: a site can be up with no
// visitors, or down with old traffic still showing.
export default function StatusView() {
  const { scopeName } = useConsole()
  return <StatusBoard feed={useStatusFeed()} scope={scopeName ? bareDomain(scopeName) : null} />
}
