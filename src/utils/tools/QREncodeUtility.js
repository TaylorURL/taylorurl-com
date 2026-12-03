// QR encoding, versions 1 to 40, byte mode only: inputs are URLs or text, so the denser modes rarely help.

// The field polynomial fixed by the QR spec, plus log tables that turn multiplication into addition.
const GF_PRIMITIVE = 0x11d
const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)

for (let value = 1, power = 0; power < 255; power += 1) {
  EXP[power] = value
  LOG[value] = power
  value <<= 1
  if (value & 0x100) value ^= GF_PRIMITIVE
}
for (let power = 255; power < 512; power += 1) EXP[power] = EXP[power - 255]

/** Multiplication in GF(256). Zero has no logarithm, so it is answered first. */
function gfMultiply(a, b) {
  if (a === 0 || b === 0) return 0
  return EXP[LOG[a] + LOG[b]]
}

/** Generator polynomial for `degree` parity codewords, cached because every block asks for it. */
const generators = new Map()

function generatorPolynomial(degree) {
  const held = generators.get(degree)
  if (held) return held

  let poly = new Uint8Array([1])
  for (let step = 0; step < degree; step += 1) {
    const next = new Uint8Array(poly.length + 1)
    for (let index = 0; index < poly.length; index += 1) {
      next[index] ^= poly[index]
      next[index + 1] ^= gfMultiply(poly[index], EXP[step])
    }
    poly = next
  }
  generators.set(degree, poly)
  return poly
}

/** The parity codewords for one block, as polynomial division's remainder. */
function parityFor(data, count) {
  const generator = generatorPolynomial(count)
  const remainder = new Uint8Array(count)

  for (const byte of data) {
    const factor = byte ^ remainder[0]
    remainder.copyWithin(0, 1)
    remainder[count - 1] = 0
    if (factor !== 0) {
      for (let index = 0; index < count; index += 1) {
        remainder[index] ^= gfMultiply(generator[index + 1], factor)
      }
    }
  }
  return remainder
}

// Total codewords per version, data plus parity; other capacity figures derive from it.
const TOTAL_CODEWORDS = [
  26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655, 733, 815, 901, 991, 1085,
  1156, 1258, 1364, 1474, 1588, 1706, 1828, 1921, 2051, 2185, 2323, 2465, 2611, 2761, 2876, 3034,
  3196, 3362, 3532, 3706,
]

// Parity codewords per block and block counts, indexed by version, then by level in L, M, Q, H order.
const PARITY_PER_BLOCK = [
  [7, 10, 13, 17],
  [10, 16, 22, 28],
  [15, 26, 18, 22],
  [20, 18, 26, 16],
  [26, 24, 18, 22],
  [18, 16, 24, 28],
  [20, 18, 18, 26],
  [24, 22, 22, 26],
  [30, 22, 20, 24],
  [18, 26, 24, 28],
  [20, 30, 28, 24],
  [24, 22, 26, 28],
  [26, 22, 24, 22],
  [30, 24, 20, 24],
  [22, 24, 30, 24],
  [24, 28, 24, 30],
  [28, 28, 28, 28],
  [30, 26, 28, 28],
  [28, 26, 26, 26],
  [28, 26, 30, 28],
  [28, 26, 28, 30],
  [28, 28, 30, 24],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [26, 28, 30, 30],
  [28, 28, 28, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
  [30, 28, 30, 30],
]

const BLOCK_COUNT = [
  [1, 1, 1, 1],
  [1, 1, 1, 1],
  [1, 1, 2, 2],
  [1, 2, 2, 4],
  [1, 2, 4, 4],
  [2, 4, 4, 4],
  [2, 4, 6, 5],
  [2, 4, 6, 6],
  [2, 5, 8, 8],
  [4, 5, 8, 8],
  [4, 5, 8, 11],
  [4, 8, 10, 11],
  [4, 9, 12, 16],
  [4, 9, 16, 16],
  [6, 10, 12, 18],
  [6, 10, 17, 16],
  [6, 11, 16, 19],
  [6, 13, 18, 21],
  [7, 14, 21, 25],
  [8, 16, 20, 25],
  [8, 17, 23, 25],
  [9, 17, 23, 34],
  [9, 18, 25, 30],
  [10, 20, 27, 32],
  [12, 21, 29, 35],
  [12, 23, 34, 37],
  [12, 25, 34, 40],
  [13, 26, 35, 42],
  [14, 28, 38, 45],
  [15, 29, 40, 48],
  [16, 31, 43, 51],
  [17, 33, 45, 54],
  [18, 35, 48, 57],
  [19, 37, 51, 60],
  [19, 38, 53, 63],
  [20, 40, 56, 66],
  [21, 43, 59, 70],
  [22, 45, 62, 74],
  [24, 47, 65, 77],
  [25, 49, 68, 81],
]

// Alignment centre coordinates; every pairing is used except the three on a finder pattern.
const ALIGNMENT_CENTRES = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
  [6, 26, 50, 74],
  [6, 30, 54, 78],
  [6, 30, 56, 82],
  [6, 30, 58, 86],
  [6, 34, 62, 90],
  [6, 28, 50, 72, 94],
  [6, 26, 50, 74, 98],
  [6, 30, 54, 78, 102],
  [6, 28, 54, 80, 106],
  [6, 32, 58, 84, 110],
  [6, 30, 58, 86, 114],
  [6, 34, 62, 90, 118],
  [6, 26, 50, 74, 98, 122],
  [6, 30, 54, 78, 102, 126],
  [6, 26, 52, 78, 104, 130],
  [6, 30, 56, 82, 108, 134],
  [6, 34, 60, 86, 112, 138],
  [6, 30, 58, 86, 114, 142],
  [6, 34, 62, 90, 118, 146],
  [6, 30, 54, 78, 102, 126, 150],
  [6, 24, 50, 76, 102, 128, 154],
  [6, 28, 54, 80, 106, 132, 158],
  [6, 32, 58, 84, 110, 136, 162],
  [6, 26, 54, 82, 110, 138, 166],
  [6, 30, 58, 86, 114, 142, 170],
]

// Format bits per level are not in level order, so they are listed rather than derived.
export const LEVELS = [
  { id: 'L', label: 'Low', recovers: 0.07, bits: 0b01 },
  { id: 'M', label: 'Medium', recovers: 0.15, bits: 0b00 },
  { id: 'Q', label: 'Strong', recovers: 0.25, bits: 0b11 },
  { id: 'H', label: 'Strongest', recovers: 0.3, bits: 0b10 },
]

const MODE_BYTE = 0b0100

/** Data codewords a version and level leave for the payload and its header. */
function dataCodewords(version, level) {
  const index = version - 1
  return TOTAL_CODEWORDS[index] - PARITY_PER_BLOCK[index][level] * BLOCK_COUNT[index][level]
}

/** Bits for the character count: 8 up to version 9, 16 above. */
const countBits = version => (version < 10 ? 8 : 16)

/** The smallest version holding these bytes at this level, or null. */
function versionFor(byteLength, level, minVersion) {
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
function payloadCodewords(bytes, version, level) {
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
function interleave(codewords, version, level) {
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

// `reserved` marks modules owned by fixed patterns so data placement skips them.
function blankGrid(size) {
  return {
    size,
    modules: Array.from({ length: size }, () => new Uint8Array(size)),
    reserved: Array.from({ length: size }, () => new Uint8Array(size)),
  }
}

function setModule(grid, row, column, dark) {
  grid.modules[row][column] = dark ? 1 : 0
  grid.reserved[row][column] = 1
}

/** A finder pattern and the light separator around it, at one corner. */
function placeFinder(grid, row, column) {
  for (let y = -1; y <= 7; y += 1) {
    for (let x = -1; x <= 7; x += 1) {
      const atRow = row + y
      const atColumn = column + x
      if (atRow < 0 || atRow >= grid.size || atColumn < 0 || atColumn >= grid.size) continue
      const edge = Math.max(Math.abs(y - 3), Math.abs(x - 3))
      setModule(grid, atRow, atColumn, edge !== 2 && edge <= 3)
    }
  }
}

function placeAlignment(grid, row, column) {
  for (let y = -2; y <= 2; y += 1) {
    for (let x = -2; x <= 2; x += 1) {
      setModule(grid, row + y, column + x, Math.max(Math.abs(y), Math.abs(x)) !== 1)
    }
  }
}

/** The fixed patterns: finders, timing, alignment, and the one dark module. */
function placeFunctionPatterns(grid, version) {
  const last = grid.size - 1

  placeFinder(grid, 0, 0)
  placeFinder(grid, 0, last - 6)
  placeFinder(grid, last - 6, 0)

  for (let along = 8; along < grid.size - 8; along += 1) {
    setModule(grid, 6, along, along % 2 === 0)
    setModule(grid, along, 6, along % 2 === 0)
  }

  const centres = ALIGNMENT_CENTRES[version - 1]
  for (const row of centres) {
    for (const column of centres) {
      const onFinder =
        (row === 6 && column === 6) ||
        (row === 6 && column === last - 6) ||
        (row === last - 6 && column === 6)
      if (!onFinder) placeAlignment(grid, row, column)
    }
  }

  setModule(grid, last - 7, 8, true)

  // Format bands are written after masking, because they record which mask won.
  for (let offset = 0; offset <= 8; offset += 1) {
    if (offset !== 6) {
      grid.reserved[8][offset] = 1
      grid.reserved[offset][8] = 1
    }
  }
  for (let offset = 0; offset < 8; offset += 1) {
    grid.reserved[8][last - offset] = 1
    grid.reserved[last - offset][8] = 1
  }

  if (version >= 7) {
    for (let bit = 0; bit < 18; bit += 1) {
      const row = Math.floor(bit / 3)
      const column = last - 10 + (bit % 3)
      grid.reserved[row][column] = 1
      grid.reserved[column][row] = 1
    }
  }
}

/** BCH remainder against a generator, used by both information bands. */
function bchRemainder(value, generator, width) {
  let remainder = value
  const generatorWidth = 32 - Math.clz32(generator)
  while (32 - Math.clz32(remainder) >= generatorWidth) {
    remainder ^= generator << (32 - Math.clz32(remainder) - generatorWidth)
  }
  return remainder & ((1 << width) - 1)
}

const FORMAT_GENERATOR = 0b101_0011_0111
const FORMAT_MASK = 0b101_0100_0001_0010
const VERSION_GENERATOR = 0b1_1111_0010_0101

function writeFormatInformation(grid, level, mask) {
  const seed = (LEVELS[level].bits << 3) | mask
  const bits = ((seed << 10) | bchRemainder(seed << 10, FORMAT_GENERATOR, 10)) ^ FORMAT_MASK
  const last = grid.size - 1

  // Written twice for damage tolerance; the second copy splits after bit seven because the dark module takes the eighth spot.
  for (let bit = 0; bit < 15; bit += 1) {
    // Most significant bit first.
    const dark = ((bits >> (14 - bit)) & 1) === 1

    const near = bit < 6 ? bit : bit < 8 ? bit + 1 : bit === 8 ? 7 : 14 - bit
    if (bit < 8) grid.modules[8][near] = dark ? 1 : 0
    else grid.modules[near][8] = dark ? 1 : 0

    if (bit < 7) grid.modules[last - bit][8] = dark ? 1 : 0
    else grid.modules[8][last - 14 + bit] = dark ? 1 : 0
  }
}

function writeVersionInformation(grid, version) {
  if (version < 7) return
  const bits = (version << 12) | bchRemainder(version << 12, VERSION_GENERATOR, 12)
  const last = grid.size - 1

  for (let bit = 0; bit < 18; bit += 1) {
    const dark = ((bits >> bit) & 1) === 1
    const row = Math.floor(bit / 3)
    const column = last - 10 + (bit % 3)
    grid.modules[row][column] = dark ? 1 : 0
    grid.modules[column][row] = dark ? 1 : 0
  }
}

// Column six is the timing line and is skipped, not counted.
function placeData(grid, codewords) {
  let bit = 0
  let upward = true

  for (let right = grid.size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < grid.size; step += 1) {
      const row = upward ? grid.size - 1 - step : step
      for (const column of [right, right - 1]) {
        if (grid.reserved[row][column]) continue
        const byte = codewords[bit >> 3]
        grid.modules[row][column] = byte === undefined ? 0 : (byte >> (7 - (bit & 7))) & 1
        bit += 1
      }
    }
    upward = !upward
  }
}

// The spec's eight masks: true means the module at that position is flipped.
const MASKS = [
  (row, column) => (row + column) % 2 === 0,
  row => row % 2 === 0,
  (row, column) => column % 3 === 0,
  (row, column) => (row + column) % 3 === 0,
  (row, column) => (Math.floor(row / 2) + Math.floor(column / 3)) % 2 === 0,
  (row, column) => ((row * column) % 2) + ((row * column) % 3) === 0,
  (row, column) => (((row * column) % 2) + ((row * column) % 3)) % 2 === 0,
  (row, column) => (((row + column) % 2) + ((row * column) % 3)) % 2 === 0,
]

function applyMask(grid, mask) {
  const flips = MASKS[mask]
  for (let row = 0; row < grid.size; row += 1) {
    for (let column = 0; column < grid.size; column += 1) {
      if (!grid.reserved[row][column] && flips(row, column)) {
        grid.modules[row][column] ^= 1
      }
    }
  }
}

// The finder-like sequence rule three looks for, in both directions.
const FINDER_RUN = [1, 0, 1, 1, 1, 0, 1]

// Penalty score by the spec's four rules; the lowest-scoring mask is used.
function penalty(grid) {
  const { size, modules } = grid
  let score = 0

  const line = (at, along) =>
    along === 'row' ? index => modules[at][index] : index => modules[index][at]

  for (const along of ['row', 'column']) {
    for (let at = 0; at < size; at += 1) {
      const read = line(at, along)
      let run = 1
      for (let index = 1; index < size; index += 1) {
        if (read(index) === read(index - 1)) {
          run += 1
          if (run === 5) score += 3
          else if (run > 5) score += 1
        } else {
          run = 1
        }
      }
      // The grid edge counts as the four light modules rule three needs.
      for (let index = 0; index + 6 < size; index += 1) {
        let matches = true
        for (let offset = 0; offset < 7; offset += 1) {
          if (read(index + offset) !== FINDER_RUN[offset]) {
            matches = false
            break
          }
        }
        if (!matches) continue
        let before = 0
        for (let back = index - 1; back >= 0 && back > index - 5 && read(back) === 0; back -= 1) {
          before += 1
        }
        let after = 0
        for (let on = index + 7; on < size && on < index + 11 && read(on) === 0; on += 1) after += 1
        // Light on both sides counts twice, per the spec.
        if (before === 4) score += 40
        if (after === 4) score += 40
      }
    }
  }

  for (let row = 0; row + 1 < size; row += 1) {
    for (let column = 0; column + 1 < size; column += 1) {
      const first = modules[row][column]
      if (
        first === modules[row][column + 1] &&
        first === modules[row + 1][column] &&
        first === modules[row + 1][column + 1]
      ) {
        score += 3
      }
    }
  }

  let dark = 0
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) dark += modules[row][column]
  }
  const share = (dark * 100) / (size * size)
  score += Math.floor(Math.abs(share - 50) / 5) * 10

  return score
}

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
 * @param {number} [options.minVersion] - Floor on the version, so a code can be
 *   held at a size while its contents are still being edited.
 * @param {number} [options.mask] - Fixes the mask rather than scoring for it,
 *   which is what lets a grid be compared against a known-good one.
 * @returns {{ size: number, modules: Uint8Array[], version: number, level: string,
 *   mask: number, bytes: number }} The grid, one row per array, a module per entry.
 * @throws {RangeError} When the payload does not fit version 40 at this level.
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
