/** Runs new-business jobs behind outreach's auth checks, logging to `new_business_runs` so outreach's history is untouched. */

import { authorizeAdmin, connect } from '../db/DBClientService.js'
import { bearerOr401, methodsOr405 } from '../../utils/http/GuardUtility.js'
import { isScheduler } from '../../utils/http/SchedulerUtility.js'
import { ownsSchedules } from '../../constants/site/CurrentSiteConstants.js'
import { loadHeldDomains } from '../../utils/outreach/prospects/ExclusionUtility.js'
import { reportFailedRun } from '../jobs/RunFailureService.js'
import { trimRunHistory } from '../jobs/RunHistoryService.js'

const ERROR_MAX = 2000
const NOTE_MAX = 500

/** The single settings row the new-business jobs read their switches from. */
export async function readSettings(db) {
  const { data, error } = await db
    .from('new_business_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) throw new Error('new_business_settings holds no row 1')
  return data
}

/**
 * Runs one job: opens its ledger row, hands `work` the database and the
 * settings, and closes the row with what came back.
 *
 * @param {{request: object, response: object, job: 'source'|'check'|'send', work: Function}} options
 */
export async function runNewBusinessJob({ request, response, job, work }) {
  if (!ownsSchedules()) return response.status(204).end()

  const authorization = bearerOr401(request, response)
  if (!authorization) return
  if (!methodsOr405(request, response, ['GET', 'POST'])) return

  const connected = connect()
  if (!connected) {
    response.status(503).json({ error: 'The new-business jobs have no database keys.' })
    return
  }
  response.setHeader('Cache-Control', 'private, no-store')

  if (!isScheduler(authorization)) {
    const account = await authorizeAdmin(connected, authorization)
    if (account.status) {
      response.status(account.status).json({ error: account.error })
      return
    }
  }

  const db = connected.db
  if (!(await loadHeldDomains(db))) {
    response.status(503).json({ error: `the ${job} job could not read the held-domain list` })
    return
  }

  const opened = await db.from('new_business_runs').insert({ job }).select('id').single()
  if (opened.error) {
    console.error('new business %s: %s', job, opened.error.message)
    response.status(502).json({ error: `the ${job} job could not open a run` })
    return
  }
  const run = opened.data

  const counts = { examined: 0, changed: 0 }
  const close = async (message, note) => {
    const { error } = await db
      .from('new_business_runs')
      .update({
        finished_at: new Date().toISOString(),
        examined: counts.examined,
        changed: counts.changed,
        error: message ? String(message).slice(0, ERROR_MAX) : null,
        note: note ? String(note).slice(0, NOTE_MAX) : null,
      })
      .eq('id', run.id)
    if (error) console.error('new business: run %s left open: %s', run.id, error.message)
    // A failed run is only a row until something reads it, so the report leaves from here.
    if (message) {
      await reportFailedRun(db, { table: 'new_business_runs', job, runId: run.id, message })
    }
  }

  try {
    const settings = await readSettings(db)
    const detail = (await work({ db, settings, counts })) ?? {}
    // A trim that fails fails the run, so Job Watch raises it rather than the table growing unseen.
    const untrimmed = await trimRunHistory(db, 'new_business_runs', job)
    if (untrimmed && !detail.error)
      detail.error = `the run history could not be trimmed: ${untrimmed}`
    await close(detail.error, detail.note)
    response.status(200).json({ job, run: run.id, ...counts, ...detail })
  } catch (cause) {
    const message = cause?.message || String(cause)
    console.error('new business %s: %s', job, message)
    await close(message)
    response
      .status(502)
      .json({ job, run: run.id, ...counts, error: `the ${job} job did not complete` })
  }
}
