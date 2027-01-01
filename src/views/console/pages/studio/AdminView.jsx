import { useState } from 'react'
import { useSession } from '@hooks/sessions/useSession'
import { useAdminFeed } from '@hooks/console/useAdminFeed'
import { ConsoleError } from '../../../../components/console/ConsoleError'
import { PageHead } from '../../../../components/console/PageHead'
import { Panel } from '../../../../components/console/Panel'
import { PickSplit } from '../../../../components/console/PickSplit'
import { PillTabs } from '../../../../components/console/PillTabs'
import { SearchField } from '../../../../components/console/SearchField'
import { SectionNotice } from '../../../../components/console/SectionNotice'
import { Segmented } from '../../../../components/console/Segmented'
import { ACCOUNT_ROLES } from '../../../../constants/console/RosterConstants'
import { useViewKey } from '../../../../hooks/console/useViewKey'
import { personMatches, siteMatches } from '../../../../utils/console/AdminRosterUtility'
import { PeopleList } from '../../parts/people/PeopleList'
import { PersonPanel } from '../../parts/people/PersonPanel'
import { SitePanel } from '../../parts/people/SitePanel'
import { SitesList } from '../../parts/people/SitesList'

// This page enforces nothing: the endpoint refuses non-admins and each change is a database
// function with its own rules.

const VIEWS = [
  { key: 'people', label: 'People' },
  { key: 'sites', label: 'Sites' },
]

const EVERYONE = 'all'

function PanelWaiting({ loading, children }) {
  return (
    <Panel color="blue" busy={loading}>
      <p className="m-auto max-w-[18rem] text-center text-[19px] font-semibold">
        {loading ? '' : children}
      </p>
    </Panel>
  )
}

export default function AdminView() {
  const { session } = useSession()
  const token = session?.access_token ?? null
  const { data, error, loading, acting, act } = useAdminFeed({ token, enabled: Boolean(token) })

  const people = data?.people || []
  const sites = [...(data?.sites || [])].sort((a, b) => a.name.localeCompare(b.name))
  const me = session?.user?.id ?? null
  const [view, go, params] = useViewKey(VIEWS)
  const [role, setRole] = useState(EVERYONE)
  const [peopleQuery, setPeopleQuery] = useState('')
  const [sitesQuery, setSitesQuery] = useState('')

  const onPeople = view === 'people'
  const shownPeople = people.filter(
    person => (role === EVERYONE || person.role === role) && personMatches(person, peopleQuery)
  )
  const shownSites = sites.filter(site => siteMatches(site, sitesQuery))

  // A wide screen always has somebody open beside the list, so the first row stands in until a pick.
  const picked = params.get('open')
  const person = people.find(one => one.profile_id === picked) ?? shownPeople[0]
  const site = sites.find(one => one.site_id === picked) ?? shownSites[0]
  const pick = id => go(view, { open: id })

  const roles = [
    { key: EVERYONE, label: 'All', count: people.length, loading },
    ...ACCOUNT_ROLES.map(one => ({
      key: one.value,
      label: one.value === 'staff' ? 'Staff' : `${one.label}s`,
      count: people.filter(known => known.role === one.value).length,
      loading,
    })).filter(one => one.count),
  ]

  const head = (
    <PageHead title={onPeople ? 'People' : 'Sites'}>
      {onPeople && !loading && roles.length > 2 && (
        <PillTabs views={roles} current={role} onPick={setRole} label="Roles" />
      )}
      <Segmented
        label="What to list"
        value={view}
        onPick={next => go(next, { open: null })}
        options={VIEWS.map(one => ({ value: one.key, label: one.label }))}
      />
    </PageHead>
  )

  if (error && !data) {
    return (
      <>
        {head}
        <SectionNotice title="The Accounts Did Not Load">{error}</SectionNotice>
      </>
    )
  }

  return (
    <>
      {head}
      <ConsoleError>{error}</ConsoleError>
      {onPeople ? (
        <PickSplit
          open={people.some(one => one.profile_id === picked)}
          list={
            <>
              <SearchField
                label="Search people"
                placeholder="Name or email"
                value={peopleQuery}
                onChange={setPeopleQuery}
              />
              <PeopleList
                people={shownPeople}
                whole={people.length}
                current={person?.profile_id}
                loading={loading}
                onPick={pick}
              />
            </>
          }
        >
          {person ? (
            <PersonPanel
              key={person.profile_id}
              person={person}
              sites={sites}
              mine={person.profile_id === me}
              acting={acting}
              act={act}
              onClose={() => pick(null)}
            />
          ) : (
            <PanelWaiting loading={loading}>
              Pick somebody to set their role and their sites.
            </PanelWaiting>
          )}
        </PickSplit>
      ) : (
        <PickSplit
          open={sites.some(one => one.site_id === picked)}
          list={
            <>
              <SearchField
                label="Search sites"
                placeholder="Site or owner"
                value={sitesQuery}
                onChange={setSitesQuery}
              />
              <SitesList
                sites={shownSites}
                whole={sites.length}
                current={site?.site_id}
                loading={loading}
                onPick={pick}
              />
            </>
          }
        >
          {site ? (
            <SitePanel
              key={site.site_id}
              site={site}
              people={people}
              acting={acting}
              act={act}
              onClose={() => pick(null)}
            />
          ) : (
            <PanelWaiting loading={loading}>
              Pick a site to set its owner and who can open it.
            </PanelWaiting>
          )}
        </PickSplit>
      )}
    </>
  )
}
