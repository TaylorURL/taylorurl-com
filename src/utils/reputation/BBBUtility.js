import { BBB_SEAL_SRC } from '../../constants/reputation/BBBConstants.js'

/**
 * Whether this business may call itself BBB Accredited.
 *
 * @returns {boolean} True while the seal BBB issues for it is held.
 */
export function bbbAccredited() {
  return Boolean(BBB_SEAL_SRC)
}
