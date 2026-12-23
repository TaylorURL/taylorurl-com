import { useState } from 'react'
import { Link } from 'react-router-dom'
import CheckProgress from '@components/conversion/CheckProgress'
import CheckScope from '@components/conversion/CheckScope'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { Fields } from '@components/site/Fields'
import { Opening } from '@components/site/Opening'
import { NAV_GROUPS } from '@constants/navigation/NavigationConstants'
import { bandOf } from '@lib/utils/speed-check/BandUtility.js'
import { useToast } from '@hooks/chrome/useToast'
import { faultFromResponse, faultMessage } from '@utils/errors/FaultUtility'
import { enquiryLines, reportFor } from '@utils/tools/FindingsUtility'
import { STAGES, stageAt } from '@utils/tools/ProgressUtility'
import { useElapsed } from '../../../hooks/tools/useElapsed'
import { useHandedOver } from '../../../hooks/tools/useHandedOver'
import { SearchPicture } from './SearchPicture'
import ToolEnquiry from './ToolEnquiry'

// Names the address, not the inner failure, because the address is what the visitor can fix.
const NOT_READ = 'That address could not be read. Check the spelling and run it again.'

const STAGE_LABELS = STAGES.map(stage => stage.label)

// A pass is shown as plainly as a failure, so the report reads as fair.
const STATES = {
  fail: 'Costing you',
  warn: 'Worth fixing',
  pass: 'Passing',
  unknown: 'Not read',
}

// Read from the navigation, which names all six service pages a finding can link to.
const SERVICE_NAMES = Object.fromEntries(
  (NAV_GROUPS.find(group => group.key === 'services')?.items || []).map(item => [
    item.to,
    item.label,
  ])
)

const serviceName = path => SERVICE_NAMES[path] || 'What This Covers'

/** What a report found, as the picture of a search result draws it. */
const listingOf = reading => ({
  host: reading.site.host,
  title: reading.page?.title?.text ?? null,
  description: reading.page?.description?.text ?? null,
  shares: Boolean(reading.page?.ogImage),
})

// api/site-audit returns figures only; every sentence on the report is written here.
// A check that could not run shows as not read, never as a failure, since owners forward this report.
export default function GooglePresenceCheck({ tool }) {
  const toast = useToast()
  const handed = useHandedOver('site')
  const [typed, setTyped] = useState(null)
  const address = typed ?? handed
  const [status, setStatus] = useState('idle')
  const [reading, setReading] = useState(null)
  const [fault, setFault] = useState(null)

  const report = reading ? reportFor(reading) : null
  const running = status === 'reading'

  const { elapsed, restart } = useElapsed(running)

  // Shown twice: the toast for whoever is watching, the line under the form for whoever looked away during the long wait.
  const failed = said => {
    setFault(said)
    toast(said, 'error')
    setStatus('idle')
  }

  const run = async event => {
    event.preventDefault()
    if (running) return
    if (!address.trim()) {
      document.getElementById('check-site')?.focus()
      return
    }

    setStatus('reading')
    setFault(null)
    setReading(null)
    restart()

    try {
      const response = await fetch(`/api/site-audit?site=${encodeURIComponent(address.trim())}`)
      const body = await response.json().catch(() => null)
      if (!response.ok) {
        failed(faultFromResponse(response, body, NOT_READ))
        return
      }
      setReading(body)
      setStatus('done')
    } catch (cause) {
      failed(faultMessage(cause, NOT_READ))
    }
  }

  return (
    <>
      <Opening
        ground="pale"
        className="tu-seen"
        title="See what Google sees."
        lead={!reading && !running && tool.lede}
      >
        <Fields as="form" className="tu-seen-form" onSubmit={run}>
          <div>
            <label htmlFor="check-site">Web address</label>
            <input
              id="check-site"
              name="site"
              type="text"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              value={address}
              onChange={event => setTyped(event.target.value)}
              disabled={running}
              placeholder="yourbusiness.com"
            />
          </div>
          <button type="submit" disabled={running} className="tu-act is-fill">
            {running ? 'Checking…' : 'Run the Check'}
          </button>
          {/* Not tied to the field with aria-invalid: a failed run is as often the measurement as the address. */}
          {fault && <p className="tu-error">{fault}</p>}
        </Fields>

        {running ? (
          <CheckProgress
            address={address.trim()}
            elapsed={elapsed}
            stages={STAGE_LABELS}
            at={stageAt(elapsed)}
            note="Google loads the page on its own hardware, which takes most of a minute. Leave this open."
          />
        ) : (
          (!reading || reading.page) && (
            <SearchPicture listing={reading ? listingOf(reading) : undefined} />
          )
        )}
      </Opening>

      {report ? (
        <>
          <Band ground="white" className="tu-found" label="The report">
            <Answer as="h2" size="large">
              {headlineFor(report)}
            </Answer>
            <p className="tu-found-from">Read from {reading.site.host} just now, worst first.</p>
            <Scores reading={reading} />
            <Findings findings={report.findings} />
          </Band>
          <ToolEnquiry
            summary={enquiryLines(report)}
            projectType="Google Presence Check"
            idPrefix="check"
            placeholder="What does your business do, and which of these matters most to you?"
          />
        </>
      ) : (
        <>
          <Band ground="white">
            <CheckScope
              title="What gets checked"
              items={[
                'How long the page takes to become usable on a phone.',
                'Whether your business details are in a form Google reads.',
                'What your link looks like when somebody shares it.',
                'Whether the address answers one way rather than two.',
              ]}
              note="Rankings, review counts and what competitors are doing cannot be measured for free, so they are not in this report."
            />
          </Band>
          <Closing text="Can you check what Google sees on my site?" />
        </>
      )}
    </>
  )
}

/** What the report says about itself, before any single finding. */
function headlineFor(report) {
  const { fail, warn } = report.counts
  if (fail === 0 && warn === 0) return 'Nothing here needs fixing.'
  if (fail === 0) return `${warn} thing${warn === 1 ? '' : 's'} worth tightening up.`
  return `${fail} thing${fail === 1 ? '' : 's'} costing you visitors.`
}

const SCORE_ROWS = [
  { key: 'performance', label: 'Speed' },
  { key: 'accessibility', label: 'Usable by anyone' },
  { key: 'bestPractices', label: 'Built right' },
  { key: 'seo', label: 'Findable' },
]

// Scores sit above the findings because they summarize; the findings name the work.
// The desktop row is dropped, not drawn empty, when Google did not answer in time.
function Scores({ reading }) {
  const rows = [
    { id: 'mobile', label: 'On a phone', scores: reading.mobile?.scores },
    { id: 'desktop', label: 'On a desktop', scores: reading.desktop?.scores },
  ].filter(row => row.scores)

  return (
    <div className="tu-found-scores">
      <table>
        <caption>Google&rsquo;s scores out of a hundred. The marked ones are under 90.</caption>
        <thead>
          <tr>
            <td />
            {SCORE_ROWS.map(score => (
              <th key={score.key} scope="col">
                {score.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.id}>
              <th scope="row">{row.label}</th>
              {SCORE_ROWS.map(score => {
                const value = row.scores[score.key]
                const short = ['poor', 'fair'].includes(bandOf(value))
                return (
                  <td key={score.key}>
                    <b className={short ? 'is-short' : undefined}>
                      {typeof value === 'number' ? value : '—'}
                    </b>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {!reading.desktop && (
        <p>
          Google did not return a desktop reading in time. Everything below is measured from the
          phone reading, which is the one it ranks on.
        </p>
      )}
    </div>
  )
}

/** The findings in the order they arrive: what needs work large, the rest as a list under it. */
function Findings({ findings }) {
  const needsWork = finding => finding.state === 'fail' || finding.state === 'warn'
  const settled = findings.filter(finding => !needsWork(finding))
  return (
    <>
      <ol className="tu-found-work">
        {findings.filter(needsWork).map(finding => (
          <li key={finding.id} className={finding.state === 'warn' ? 'is-lesser' : undefined}>
            <p>
              <b>{STATES[finding.state]}</b> {finding.label}
            </p>
            <div>
              <h3>{finding.headline}</h3>
              <p>{finding.detail}</p>
              <Link to={finding.fixes} className="tu-act is-text">
                {serviceName(finding.fixes)}
              </Link>
            </div>
          </li>
        ))}
      </ol>
      {settled.length > 0 && (
        <ul className="tu-found-fine">
          {settled.map(finding => (
            <li key={finding.id}>
              <p>{STATES[finding.state]}</p>
              <h3>{finding.headline}</h3>
              <p>{finding.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
