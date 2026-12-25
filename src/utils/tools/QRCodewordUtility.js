import {
  BLOCK_COUNT,
  PARITY_PER_BLOCK,
  TOTAL_CODEWORDS,
} from '../../constants/tools/QRVersionConstants.js'
import { parityFor } from './QRParityUtility.js'

const MODE_BYTE = 0b0100

/** Data codewords a version and level leave for the payload and its header. */
export function dataCodewords(version, level) {
  const index = version - 1
  return TOTAL_CODEWORDS[index] - PARITY_PER_BLOCK[index][level] * BLOCK_COUNT[index][level]
}

/** Bits for the character count: 8 up to version 9, 16 above. */
export const countBits = version => (version < 10 ? 8 : 16)

/** The smallest version holding these bytes at this level, or null. */
export function versionFor(byteLength, level, minVersion) {
  for (let version = Math.max(1, minVersion); version <= 40; version += 1) {
    const capacity = dataCodewords(version, level) * 8 - 4 - countBits(version)
    if (byteLength * 8 <= capacity) return version
  }
  return null
}

/** A bit sink that fills codewords most significant bit first. */
function bitWriter() {
  const bytes = []
  let pending = 0
  let filled = 0

  return {
    push(value, width) {
      for (let bit = width - 1; bit >= 0; bit -= 1) {
        pending = (pending << 1) | ((value >>> bit) & 1)
        filled += 1
        if (filled === 8) {
          bytes.push(pending)
          pending = 0
          filled = 0
        }
      }
    },
    // Zero-filling the last codeword also pads the terminator.
    finish() {
      if (filled > 0) bytes.push(pending << (8 - filled))
      return bytes
    },
  }
}

/** The payload as codewords: mode, length, bytes, terminator, then the spec's alternating pad. */
export function payloadCodewords(bytes, version, level) {
  const capacity = dataCodewords(version, level)
  const writer = bitWriter()

  writer.push(MODE_BYTE, 4)
  writer.push(bytes.length, countBits(version))
  for (const byte of bytes) writer.push(byte, 8)

  const used = 4 + countBits(version) + bytes.length * 8
  writer.push(0, Math.min(4, capacity * 8 - used))

  // The pad always starts at 0xEC, whatever the payload length.
  const codewords = writer.finish()
  const PAD = [0xec, 0x11]
  for (let index = 0; codewords.length < capacity; index += 1) codewords.push(PAD[index % 2])
  return codewords
}

// Interleaved so a scratch spreads across blocks; longer blocks go last so short ones are skipped at the end.
export function interleave(codewords, version, level) {
  const index = version - 1
  const blocks = BLOCK_COUNT[index][level]
  const parityLength = PARITY_PER_BLOCK[index][level]
  const shortLength = Math.floor(codewords.length / blocks)
  const longBlocks = codewords.length % blocks

  const data = []
  const parity = []
  let read = 0
  for (let block = 0; block < blocks; block += 1) {
    const length = shortLength + (block >= blocks - longBlocks ? 1 : 0)
    const slice = codewords.slice(read, read + length)
    read += length
    data.push(slice)
    parity.push(parityFor(slice, parityLength))
  }

  const ordered = []
  for (let column = 0; column <= shortLength; column += 1) {
    for (const block of data) if (column < block.length) ordered.push(block[column])
  }
  for (let column = 0; column < parityLength; column += 1) {
    for (const block of parity) ordered.push(block[column])
  }
  return ordered
}
