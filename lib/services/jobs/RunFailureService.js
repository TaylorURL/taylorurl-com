/**
 * The one place a scheduled job's failure is reported. Every outreach and new business run closes
 * through here, so a job that breaks says so instead of leaving a row in `outreach_runs` or
 * `new_business_runs` that nothing reads. Before this, the send job failed 108 runs in a row in silence.
 *
 * Only the first failure of a run reports: a job broken for days sends one notice, not one every tick.
 */

import { sendNotice } from '../mail/NoticeService.js'

const ERROR_SHOWN = 600

/** Whether the run before this one also failed. Unreadable history reports, since silence is the fault being fixed. */
async function alreadyFailing(db, table, job, runId) {
  const { data, error } = await db
    .from(table)
    .select('error')
    .eq('job', job)
    .neq('id', runId)
    .not('finished_at', 'is', null)
    .order('started_at', { ascending: false })
    .limit(1)
  if (error) return false
  return Boolean(data?.[0]?.error)
}

/**
 * Reports a run that closed on an error.
 *
 * @param {object} db A service-role client.
 * @param {{table: string, job: string, runId: (string|number), message: string}} run
 *   `table` is `outreach_runs` or `new_business_runs`; `message` is what was saved on the row.
 * @returns {Promise<boolean>} Whether a notice went out.
 */
export async function reportFailedRun(db, { table, job, runId, message }) {
  const said = String(message ?? '').trim()
  if (!said) return false
  const key = process.env.RESEND_API_KEY
  try {
    if (await alreadyFailing(db, table, job, runId)) return false
    if (!key) {
      console.error('jobs: the %s job failed and there is no mail key to report it with', job)
      return false
    }
    await sendNotice(
      {
        subject: `The ${job} job is failing`,
        text:
          `The ${job} job stopped on an error. Run ${runId} in ${table} carries it.\n\n` +
          `${said.slice(0, ERROR_SHOWN)}\n\n` +
          'Every run of this job fails the same way until the cause is fixed. ' +
          'This is the first failure after a run that worked, so no further notice goes out ' +
          'while it stays broken.',
      },
      key
    )
    return true
  } catch (cause) {
    console.error('jobs: the %s failure went unreported: %s', job, cause?.message || cause)
    return false
  }
}
