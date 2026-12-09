/**
 * Auth and run logging for a scheduled job. A run row opens before the work, so a job that dies
 * partway leaves an unfinished row instead of no trace.
 */

import { ownsSchedules } from '../../constants/site/CurrentSiteConstants.js'
import { authorizeAdmin, connect } from '../db/DBClientService.js'
import { bearerOr401, methodsOr405 } from '../../utils/http/GuardUtility.js'
import { isScheduler } from '../../utils/http/SchedulerUtility.js'
import { reportFailedRun } from './RunFailureService.js'
import { trimRunHistory } from './RunHistoryService.js'

/** Every scheduled job's run rows. */
const TABLE = 'job_runs'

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

async function openRun(db, job) {
  const { data, error } = await db.from(TABLE).insert({ job }).select('id, started_at').single()
  if (error) throw new Error(error.message)
  return data
}

async function closeRun(db, run, job, counts, message, note) {
  const { error } = await db
    .from(TABLE)
    .update({
      finished_at: new Date().toISOString(),
      examined: counts.examined,
      changed: counts.changed,
      error: message ? String(message).slice(0, ERROR_MAX) : null,
      note: note ? String(note).slice(0, NOTE_MAX) : null,
    })
    .eq('id', run.id)
  if (error) console.error('%s: run %s left open: %s', job, run.id, error.message)
  // A failed run is only a row until something reads it, so the report leaves from here.
  if (message) {
    await reportFailedRun(db, { table: TABLE, job, runId: run.id, message })
  }
}

/**
 * Runs one job with auth and a run row in `job_runs`. `work({ db, run, counts })` may return `error` and
 * `note` (saved on the run) and `status` (replaces 200). A throw is saved on the run and answered as a 502.
 */
export async function runJob({ request, response, job, work }) {
  // Checked first: a wrong-site call that got further would open a run on the wrong deployment.
  if (!ownsSchedules()) return response.status(204).end()

  const authorization = bearerOr401(request, response)
  if (!authorization) return
  if (!methodsOr405(request, response, ['GET', 'POST'])) return

  const connected = connect()
  if (!connected) {
    response.status(503).json({
      error:
        'The scheduled jobs have no database keys. Set SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY on the deployment.',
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

  let run = null
  try {
    run = await openRun(db, job)
  } catch (cause) {
    console.error('%s: %s', job, cause.message)
    response.status(502).json({ error: `the ${job} job could not open a run` })
    return
  }

  const counts = { examined: 0, changed: 0 }
  try {
    const { status = 200, ...detail } = (await work({ db, run, counts })) ?? {}
    // A trim that fails fails the run, so Job Watch raises it rather than the table growing unseen.
    const untrimmed = await trimRunHistory(db, TABLE, job)
    if (untrimmed && !detail.error)
      detail.error = `the run history could not be trimmed: ${untrimmed}`
    await closeRun(db, run, job, counts, detail.error, detail.note)
    response.status(status).json({ job, run: run.id, ...counts, ...detail })
  } catch (cause) {
    const message = cause?.message || String(cause)
    console.error('%s: %s', job, message)
    await closeRun(db, run, job, counts, message)
    response
      .status(502)
      .json({ job, run: run.id, ...counts, error: `the ${job} job did not complete` })
  }
}
