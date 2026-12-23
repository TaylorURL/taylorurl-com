// Bold widths of the page's face, in hundredths of an em, for the letters that aren't near the usual.
const NARROW = {
  ' ': 20,
  e: 54,
  f: 36,
  i: 27,
  j: 28,
  l: 28,
  r: 37,
  s: 52,
  t: 38,
  x: 53,
  I: 28,
  T: 54,
}
const WIDE = { m: 86, w: 80, M: 84, W: 94, D: 68, G: 70, H: 70, N: 72, O: 74, C: 64, P: 59, B: 64 }
const USUAL = 57
const TRACKING = -4.5

/** How wide a short name is set in the display face, in ems. Close enough to fit one to a line. */
export function widthOf(text) {
  const units = [...text].reduce(
    (sum, letter) => sum + (NARROW[letter] ?? WIDE[letter] ?? USUAL) + TRACKING,
    0
  )
  return Math.round(units) / 100
}
