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

export function applyMask(grid, mask) {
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
export function penalty(grid) {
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
