import { useState } from 'react'
import { useSession } from '@hooks/sessions/useSession'
import { useAdminFeed } from '@hooks/console/useAdminFeed'
import { Area } from '../../../../components/console/Area'
import { ConsoleError } from '../../../../components/console/ConsoleError'
import { ConsolePage } from '../../../../components/console/ConsolePage'
import { SectionNotice } from '../../../../components/console/SectionNotice'
import { ViewNav } from '../../../../components/console/ViewNav'
import { useViewKey } from '../../../../hooks/console/useViewKey'
import { personMatches, siteMatches } from '../../../../utils/console/AdminRosterUtility'
import { PeopleRoll, PeopleTable } from '../../parts/AdminPeople'
import { SitesRoll, SitesTable } from '../../parts/AdminSites'

// This page enforces nothing: the endpoint refuses non-admins and each change is a database
// function with its own rules.

const ADMIN_VIEWS = [
  { key: 'people', label: 'People' },
  { key: 'sites', label: 'Sites' },
]

export default function AdminView() {
  const { session } = useSession()
  const token = session?.access_token ?? null
  const { data, error, loading, acting, act } = useAdminFeed({ token, enabled: Boolean(token) })

  const people = data?.people || []
  const sites = data?.sites || []
  const me = session?.user?.id ?? null
  const [view, go] = useViewKey(ADMIN_VIEWS)
  const [peopleQuery, setPeopleQuery] = useState('')
  const [sitesQuery, setSitesQuery] = useState('')

  const byName = [...sites].sort((a, b) => a.name.localeCompare(b.name))
  const shownPeople = peopleQuery
    ? people.filter(person => personMatches(person, peopleQuery))
    : people
  const shownSites = sitesQuery ? byName.filter(site => siteMatches(site, sitesQuery)) : byName

  if (error && !data) return <SectionNotice>{error}</SectionNotice>

  const peopleRoll = {
    people,
    shown: shownPeople,
    query: peopleQuery,
    onQuery: setPeopleQuery,
    loading,
  }
  const sitesRoll = {
    sites: byName,
    shown: shownSites,
    query: sitesQuery,
    onQuery: setSitesQuery,
    loading,
  }

  return (
    <ConsolePage
      areas={view === 'people' ? ['nav nav', 'people sites'] : ['nav nav', 'sites people']}
      cols="minmax(0,1.45fr) minmax(0,1fr)"
      rows="auto minmax(0,1fr)"
    >
      <Area area="nav">
        <ConsoleError>{error}</ConsoleError>
        <ViewNav
          views={[
            { key: 'people', label: 'People', count: people.length, loading },
            { key: 'sites', label: 'Sites', count: sites.length, loading },
          ]}
          current={view}
          onPick={go}
          label="Admin views"
        />
      </Area>

      {view === 'people' ? (
        <>
          <PeopleTable
            area="people"
            {...peopleRoll}
            sites={byName}
            me={me}
            acting={acting}
            act={act}
          />
          <SitesRoll area="sites" {...sitesRoll} />
        </>
      ) : (
        <>
          <SitesTable area="sites" {...sitesRoll} people={people} acting={acting} act={act} />
          <PeopleRoll area="people" {...peopleRoll} />
        </>
      )}
    </ConsolePage>
  )
}
