import { fail } from '../../harness/CheckRunnerService.js'
import { PAGE } from './PageSourceService.js'

// The traffic tracker is cross-origin, in CORS mode, on filter lists and `defer`, so its first
// failure is retried rather than filed.
export const TRACKER = PAGE.match(/<script[^>]*analytics-tracker[^>]*>/)
if (!TRACKER) {
  fail('the page no longer carries the traffic tracker tag')
  process.exit(1)
}
export const TRACKER_SRC = (TRACKER[0].match(/src="([^"]*)"/) || [])[1]
