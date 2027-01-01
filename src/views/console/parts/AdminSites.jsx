import { displayDomain } from '@utils/domains/DomainUtility'
import { EmptyRow } from '../../../components/console/EmptyRow'
import { Panel } from '../../../components/console/Panel'
import { PanelBody } from '../../../components/console/PanelBody'
import { PanelFoot } from '../../../components/console/PanelFoot'
import { SiteIcon } from '../../../components/console/SiteIcon'
import { SkeletonRows } from '../../../components/console/SkeletonRows'
import { DOMAIN_NOTE, SEARCHED } from '../../../constants/console/AdminRosterConstants'
import { nothing } from '../../../utils/console/AdminRosterUtility'
import { AdminMemberChip } from './AdminMemberChip'
import { AdminSearchBar } from './AdminSearchBar'

function SiteName({ site }) {
  return (
    <span className="flex items-center gap-2.5">
      <SiteIcon host={site.name} name={site.name} />
      <span
        className="min-w-0 truncate font-medium text-ink-paper"
        title={displayDomain(site.name)}
      >
        {displayDomain(site.name)}
      </span>
    </span>
  )
}

function SitesCard({ area, sites, shown, query, onQuery, loading, children }) {
  return (
    <Panel
      area={area}
      title="Sites"
      aside={query ? `${shown.length} of ${sites.length}` : `${sites.length} tracked`}
      loading={loading}
    >
      {sites.length >= SEARCHED && (
        <AdminSearchBar
          label="Search Sites"
          placeholder="Search by domain or owner"
          value={query}
          onChange={onQuery}
        />
      )}
      {children}
    </Panel>
  )
}

export function SitesTable({ people, acting, act, ...roll }) {
  const { sites, shown, loading } = roll
  return (
    <SitesCard {...roll}>
      <PanelBody>
        <table className="console-table console-table-stack" aria-busy={loading}>
          <thead>
            <tr>
              <th scope="col" className="w-[34%]">
                Site
              </th>
              <th scope="col" className="w-[24%]">
                Owner
              </th>
              <th scope="col">Readers</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows cols={3} rows={5} />
            ) : shown.length ? (
              shown.map(site => {
                const key = `site:${site.site_id}`
                return (
                  <tr key={site.site_id} className="align-top">
                    <td>
                      <SiteName site={site} />
                      <span className="text-paper-faint mt-1 block text-[14px]">
                        {(site.origins || []).length} origins
                      </span>
                      <span className="console-code block break-all text-paper-soft">
                        {site.site_key}
                      </span>
                    </td>
                    <td>
                      <select
                        aria-label={`Owner of ${displayDomain(site.name)}`}
                        value={site.owner?.profile_id || ''}
                        disabled={acting === key}
                        onChange={event =>
                          act(
                            {
                              action: 'set_owner',
                              site_id: site.site_id,
                              profile_id: event.target.value || null,
                            },
                            key
                          )
                        }
                        className="console-select w-full"
                      >
                        <option value="">Nobody</option>
                        {people.map(person => (
                          <option key={person.profile_id} value={person.profile_id}>
                            {person.full_name || person.email}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      {site.members.length ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {site.members.map(member => (
                            <AdminMemberChip
                              key={member.profile_id}
                              label={member.email}
                              source={member.source}
                              busy={acting === key}
                              onRemove={() =>
                                act(
                                  {
                                    action: 'revoke',
                                    site_id: site.site_id,
                                    profile_id: member.profile_id,
                                  },
                                  key
                                )
                              }
                            />
                          ))}
                        </div>
                      ) : (
                        <span className="console-label text-paper-faint">Nobody yet</span>
                      )}
                    </td>
                  </tr>
                )
              })
            ) : (
              <EmptyRow cols={3}>{nothing(sites, 'sites')}</EmptyRow>
            )}
          </tbody>
        </table>
      </PanelBody>
      <PanelFoot>
        <p>{DOMAIN_NOTE}</p>
      </PanelFoot>
    </SitesCard>
  )
}

export function SitesRoll(roll) {
  const { sites, shown, loading } = roll
  return (
    <SitesCard {...roll}>
      <PanelBody>
        <table className="console-table" aria-busy={loading}>
          <thead>
            <tr>
              <th scope="col" className="w-[44%]">
                Site
              </th>
              <th scope="col" className="w-[32%]">
                Owner
              </th>
              <th scope="col" className="is-end w-[24%]">
                Readers
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows cols={3} rows={5} />
            ) : shown.length ? (
              shown.map(site => (
                <tr key={site.site_id}>
                  <td>
                    <SiteName site={site} />
                  </td>
                  <td>
                    {site.owner ? (
                      <span className="block truncate" title={site.owner.email}>
                        {site.owner.full_name || site.owner.email}
                      </span>
                    ) : (
                      <span className="text-paper-faint">Nobody</span>
                    )}
                  </td>
                  <td
                    className={`is-end ${site.members.length ? 'text-ink-paper' : 'text-paper-faint'}`}
                  >
                    {site.members.length}
                  </td>
                </tr>
              ))
            ) : (
              <EmptyRow cols={3}>{nothing(sites, 'sites')}</EmptyRow>
            )}
          </tbody>
        </table>
      </PanelBody>
    </SitesCard>
  )
}
