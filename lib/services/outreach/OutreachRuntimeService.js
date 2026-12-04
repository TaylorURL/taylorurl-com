/**
 * Auth and run logging shared by every outreach job. A run row opens before the work, so a job that dies
 * partway leaves an unfinished row instead of no trace.
 */

import { ownsSchedules } from '../../constants/site/CurrentSiteConstants.js'
import { authorizeAdmin, connect } from '../db/DBClientService.js'
import { bearerOr401, methodsOr405 } from '../../utils/http/GuardUtility.js'
import { isScheduler } from '../../utils/http/SchedulerUtility.js'
import { loadHeldDomains } from '../../utils/outreach/prospects/ExclusionUtility.js'
import { reportFailedRun } from '../jobs/RunFailureService.js'
import { trimRunHistory } from '../jobs/RunHistoryService.js'

const ERROR_MAX = 2000
// Shown on a panel two lines wide.
const NOTE_MAX = 500

/** The caller ('cron' or 'admin'), or the refusal to answer with. */
async function authorize(clients, authorization) {
  if (isScheduler(authorization)) return { caller: 'cron' }
  const account = await authorizeAdmin(clients, authorization)
  if (account.status) return account
  return { caller: 'admin' }
}

async function readSettings(db) {
  const { data, error } = await db.from('outreach_settings').select('*').eq('id', 1).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) {
    throw new Error('outreach_settings holds no row 1; apply the outreach migration')
  }
  return data
}

async function openRun(db, job) {
  const { data, error } = await db
    .from('outreach_runs')
    .insert({ job })
    .select('id, started_at')
    .single()
  if (error) throw new Error(error.message)
  return data
}

async function closeRun(db, run, job, counts, message, note) {
  const { error } = await db
    .from('outreach_runs')
    .update({
      finished_at: new Date().toISOString(),
      examined: counts.examined,
      changed: counts.changed,
      error: message ? String(message).slice(0, ERROR_MAX) : null,
      note: note ? String(note).slice(0, NOTE_MAX) : null,
    })
    .eq('id', run.id)
  if (error) console.error('outreach: run %s left open: %s', run.id, error.message)
  // A failed run is only a row until something reads it, so the report leaves from here.
  if (message) {
    await reportFailedRun(db, { table: 'outreach_runs', job, runId: run.id, message })
  }
}

/** Runs `handle` over every item, at most `limit` at once, and returns results in input order. */
export async function mapWithLimit(items, limit, handle) {
  const results = new Array(items.length)
  let next = 0
  const workers = new Array(Math.min(limit, items.length)).fill(null).map(async () => {
    for (let index = next++; index < items.length; index = next++) {
      results[index] = await handle(items[index], index)
    }
  })
  await Promise.all(workers)
  return results
}

/**
 * Runs one job with auth and a run row. `work({ db, settings, run, counts })` may return `error` and `note`
 * (saved on the run) and `status` (replaces 200). A throw is saved on the run and answered as a 502.
 */
export async function runJob({ request, response, job, work }) {
  // Checked first: a wrong-site call that got further would open a run and spend PageSpeed and Places quota.
  if (!ownsSchedules()) return response.status(204).end()

  const authorization = bearerOr401(request, response)
  if (!authorization) return
  if (!methodsOr405(request, response, ['GET', 'POST'])) return

  const connected = connect()
  if (!connected) {
    response.status(503).json({
      error:
        'The outreach jobs have no database keys. Set SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY on the deployment.',
    })
    return
  }

  response.setHeader('Cache-Control', 'private, no-store')

  const caller = await authorize(connected, authorization)
  if (caller.error) {
    response.status(caller.status).json({ error: caller.error })
    return
  }

  const db = connected.db

  // Domains can't be judged without the opt-out list, so a run that can't read it stops here.
  if (!(await loadHeldDomains(db))) {
    response.status(503).json({ error: `the ${job} job could not read the held-domain list` })
    return
  }

  let run = null
  try {
    run = await openRun(db, job)
  } catch (cause) {
    console.error('outreach %s: %s', job, cause.message)
    response.status(502).json({ error: `the ${job} job could not open a run` })
    return
  }

  const counts = { examined: 0, changed: 0 }
  try {
    const settings = await readSettings(db)
    const { status = 200, ...detail } = (await work({ db, settings, run, counts })) ?? {}
    // A trim that fails fails the run, so Job Watch raises it rather than the table growing unseen.
    const untrimmed = await trimRunHistory(db, 'outreach_runs', job)
    if (untrimmed && !detail.error)
      detail.error = `the run history could not be trimmed: ${untrimmed}`
    await closeRun(db, run, job, counts, detail.error, detail.note)
    response.status(status).json({ job, run: run.id, ...counts, ...detail })
  } catch (cause) {
    const message = cause?.message || String(cause)
    console.error('outreach %s: %s', job, message)
    await closeRun(db, run, job, counts, message)
    response
      .status(502)
      .json({ job, run: run.id, ...counts, error: `the ${job} job did not complete` })
  }
}
