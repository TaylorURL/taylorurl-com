// QR encoding, versions 1 to 40, byte mode only: inputs are URLs or text, so the denser modes rarely help.

import { LEVELS } from '../../constants/tools/QRVersionConstants.js'
import {
  countBits,
  dataCodewords,
  interleave,
  payloadCodewords,
  versionFor,
} from './QRCodewordUtility.js'
import {
  blankGrid,
  placeData,
  placeFunctionPatterns,
  writeFormatInformation,
  writeVersionInformation,
} from './QRGridUtility.js'
import { applyMask, penalty } from './QRMaskUtility.js'

export { LEVELS }

const utf8 = text => Array.from(new TextEncoder().encode(text))

const levelIndex = id => {
  const found = LEVELS.findIndex(level => level.id === id)
  return found === -1 ? 1 : found
}

/** Largest payload in bytes a level can hold at version 40. */
export function maximumBytes(levelId) {
  const level = levelIndex(levelId)
  return Math.floor((dataCodewords(40, level) * 8 - 4 - countBits(40)) / 8)
}

/**
 * Encode text as a QR grid.
 * @param {string} text - The payload.
 * @param {object} [options]
 * @param {'L'|'M'|'Q'|'H'} [options.level] - Correction level, medium by default.
 * @param {number} [options.minVersion] - Smallest version, so a code keeps its size while edited.
 * @param {number} [options.mask] - Fixes the mask, so a grid can be compared to a known one.
 * @returns {QRGrid}
 * @throws {RangeError} When the payload does not fit version 40 at this level.
 * @typedef {object} QRGrid
 * @property {number} size
 * @property {Uint8Array[]} modules
 * @property {number} version
 * @property {string} level
 * @property {number} mask
 * @property {number} bytes
 */
export function encodeQr(text, { level = 'M', minVersion = 1, mask: fixed } = {}) {
  const bytes = utf8(text)
  const chosen = levelIndex(level)
  const version = versionFor(bytes.length, chosen, minVersion)
  if (version === null) {
    throw new RangeError(
      `${bytes.length} characters is more than a QR code holds. Shorten it, or point the code at a web address that carries the rest.`
    )
  }

  const codewords = interleave(payloadCodewords(bytes, version, chosen), version, chosen)
  const size = version * 4 + 17

  const candidates = fixed === undefined ? [0, 1, 2, 3, 4, 5, 6, 7] : [fixed]

  let best = null
  for (const mask of candidates) {
    const grid = blankGrid(size)
    placeFunctionPatterns(grid, version)
    placeData(grid, codewords)
    applyMask(grid, mask)
    writeFormatInformation(grid, chosen, mask)
    writeVersionInformation(grid, version)

    const score = penalty(grid)
    if (best === null || score < best.score) best = { grid, score, mask }
  }

  return {
    size,
    modules: best.grid.modules,
    version,
    level: LEVELS[chosen].id,
    mask: best.mask,
    bytes: bytes.length,
  }
}
