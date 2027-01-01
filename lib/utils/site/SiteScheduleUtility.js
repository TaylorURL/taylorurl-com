import { SITE } from '../../constants/site/CurrentSiteConstants.js'

// Whether this deployment runs the crons. Both projects register every cron, so each scheduled
// handler returns 204 when this is false, or both would send the same mail.
export function ownsSchedules() {
  return SITE.runsSchedules === true
}
