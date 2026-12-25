import { displayDomain } from '@utils/domains/DomainUtility'
import { EmptyRow } from '../../../components/console/EmptyRow'
import { Panel } from '../../../components/console/Panel'
import { PanelBody } from '../../../components/console/PanelBody'
import { PanelFoot } from '../../../components/console/PanelFoot'
import { SiteIcon } from '../../../components/console/SiteIcon'
import { SkeletonRows } from '../../../components/console/SkeletonRows'
import {
  CELL_TIGHT,
  MONO_LABEL,
  SELECT,
  TH_TIGHT,
} from '../../../constants/console/ConsoleTokenConstants'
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
        <table className="console-table text-[13px]" aria-busy={loading}>
          <thead>
            <tr>
              <th scope="col" className={`${TH_TIGHT} w-[34%]`}>
                Site
              </th>
              <th scope="col" className={`${TH_TIGHT} w-[24%]`}>
                Owner
              </th>
              <th scope="col" className={TH_TIGHT}>
                Readers
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows cols={[CELL_TIGHT, CELL_TIGHT, CELL_TIGHT]} rows={5} />
            ) : shown.length ? (
              shown.map(site => {
                const key = `site:${site.site_id}`
                return (
                  <tr key={site.site_id} className="border-hair-paper border-t align-top">
                    <td className={CELL_TIGHT}>
                      <SiteName site={site} />
                      <span className={`${MONO_LABEL} text-paper-faint block`}>
                        {(site.origins || []).length} origins
                      </span>
                      <span className="block break-all font-mono text-[12px] text-paper-soft">
                        {site.site_key}
                      </span>
                    </td>
                    <td className={CELL_TIGHT}>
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
                        className={`${SELECT} w-full`}
                      >
                        <option value="">Nobody</option>
                        {people.map(person => (
                          <option key={person.profile_id} value={person.profile_id}>
                            {person.full_name || person.email}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className={CELL_TIGHT}>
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
                        <span className={`${MONO_LABEL} text-paper-faint`}>Nobody yet</span>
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
        <p className="leading-relaxed">{DOMAIN_NOTE}</p>
      </PanelFoot>
    </SitesCard>
  )
}

export function SitesRoll(roll) {
  const { sites, shown, loading } = roll
  return (
    <SitesCard {...roll}>
      <PanelBody>
        <table className="console-table text-[13px]" aria-busy={loading}>
          <thead>
            <tr>
              <th scope="col" className={`${TH_TIGHT} w-[48%]`}>
                Site
              </th>
              <th scope="col" className={`${TH_TIGHT} w-[32%]`}>
                Owner
              </th>
              <th scope="col" className={`${TH_TIGHT} w-[20%] text-right`}>
                Readers
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows cols={[CELL_TIGHT, CELL_TIGHT, CELL_TIGHT]} rows={5} />
            ) : shown.length ? (
              shown.map(site => (
                <tr key={site.site_id} className="border-hair-paper border-t">
                  <td className={CELL_TIGHT}>
                    <SiteName site={site} />
                  </td>
                  <td className={CELL_TIGHT}>
                    {site.owner ? (
                      <span className="block truncate" title={site.owner.email}>
                        {site.owner.full_name || site.owner.email}
                      </span>
                    ) : (
                      <span className="text-paper-faint">Nobody</span>
                    )}
                  </td>
                  <td
                    className={`${CELL_TIGHT} text-right font-mono tabular-nums ${site.members.length ? 'text-ink-paper' : 'text-paper-faint'}`}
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
