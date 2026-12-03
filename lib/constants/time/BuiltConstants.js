// The year stamped by the build, so prerendered markup and the browser agree. The clock fallback
// is only for scripts and tests outside Vite.
import { dayIn } from '../../utils/time/ZoneUtility.js'

const stamped = process.env.BUILD_YEAR

export const BUILT_YEAR = Number(stamped) || Number(dayIn().slice(0, 4))
