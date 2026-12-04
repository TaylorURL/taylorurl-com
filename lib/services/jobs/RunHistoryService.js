/**
 * Keeps `outreach_runs` and `new_business_runs` from growing without end. Every run trims its own job's
 * rows older than KEEP_DAYS, so the tables hold about a month of history and no more.
 *
 * A job's newest KEEP_NEWEST rows always stay, whatever their age: Job Watch reads a job's last 12 runs,
 * and the runners read the job's last run, so a job that runs rarely or has failed for weeks keeps them.
 */

const KEEP_DAYS = 30
const KEEP_NEWEST = 12
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Deletes one job's run rows older than KEEP_DAYS, past its newest KEEP_NEWEST.
 *
 * @param {object} db A service-role client.
 * @param {string} table `outreach_runs` or `new_business_runs`.
 * @param {string} job The job whose rows are trimmed.
 * @returns {Promise<string|null>} Why the trim failed, or null when it worked.
 */
export async function trimRunHistory(db, table, job, now = new Date()) {
  try {
    const newest = await db
      .from(table)
      .select('started_at')
      .eq('job', job)
      .order('started_at', { ascending: false })
      .range(KEEP_NEWEST - 1, KEEP_NEWEST - 1)
    if (newest.error) return newest.error.message
    const kept = newest.data?.[0]?.started_at
    if (!kept) return null
    const aged = new Date(now.getTime() - KEEP_DAYS * DAY_MS).toISOString()
    const cutoff = new Date(kept).toISOString() < aged ? new Date(kept).toISOString() : aged
    const { error } = await db.from(table).delete().eq('job', job).lt('started_at', cutoff)
    return error ? error.message : null
  } catch (cause) {
    return cause?.message || String(cause)
  }
}
