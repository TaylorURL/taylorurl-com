/**
 * The year stamped by the build. Prerendered markup and the browser must show the
 * same year or React redraws the subtree and logs a mismatch, so vite.config.js
 * sets BUILD_YEAR. The clock fallback is only for scripts and tests outside Vite.
 */
import { dayIn } from '../../utils/time/ZoneUtility.js'

const stamped = process.env.BUILD_YEAR

export const BUILT_YEAR = Number(stamped) || Number(dayIn().slice(0, 4))
