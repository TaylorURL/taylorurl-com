import { DoubleSide, PlaneGeometry } from 'three'
import {
  artwork,
  assembly,
  block,
  disc,
  fillRound,
  write,
} from '@utils/register/RegisterPartUtility'

const INK = '#071a3d'
const FAINT = '#75839d'
const PAPER = [6.6, 11]
const TEETH = 16

/** What a small business's receipt says, top to bottom: words on the left, a figure on the right. */
function drawReceipt(pen, width, height) {
  fillRound(pen, [0, 0.28, width, height], 0, '#fff')
  pen.beginPath()
  for (let n = 0; n < TEETH; n++) {
    const tooth = width / TEETH
    pen.moveTo(n * tooth, 0.3)
    pen.lineTo((n + 0.5) * tooth, 0)
    pen.lineTo((n + 1) * tooth, 0.3)
  }
  pen.fill()
  write(pen, 'Paid', width / 2, 1.7, { size: 1.3, color: INK })
  for (let n = 0; n < 5; n++) {
    const y = 3.1 + n * 0.95
    fillRound(pen, [0.7, y, 2.9 - (n % 3) * 0.6, 0.26], 0.08, FAINT)
    fillRound(pen, [width - 1.9, y, 1.2, 0.26], 0.08, FAINT)
  }
  fillRound(pen, [0.7, 8, width - 1.4, 0.08], 0, INK)
  write(pen, 'Total', 0.7, 8.9, { size: 0.9, color: INK, align: 'left' })
  for (let n = 0; n < 26; n++) {
    const bar = 0.06 + ((n * 7) % 4) * 0.03
    fillRound(pen, [0.8 + n * 0.195, 9.7, bar, 1], 0, INK)
  }
}

// The paper curls back as it leaves the printer.
function receiptPaper() {
  const curl = new PlaneGeometry(...PAPER, 1, 32)
  const points = curl.attributes.position
  for (let n = 0; n < points.count; n++) {
    const bend = ((points.getY(n) + PAPER[1] / 2) / PAPER[1]) * 1.5
    points.setY(n, Math.sin(bend) * 7.3)
    points.setZ(n, -(1 - Math.cos(bend)) * 7.3)
  }
  curl.computeVertexNormals()
  const paper = artwork(PAPER, drawReceipt, [14.2, 25.6, -2.3], { density: 64 })
  paper.geometry = curl
  Object.assign(paper.material, { side: DoubleSide, transparent: false, alphaTest: 0.5 })
  paper.castShadow = true
  return paper
}

export function receiptPrinter(paint) {
  const teeth = Array.from({ length: 15 }, (_, n) =>
    block([0.28, 0.34, 0.3], 0.05, paint.steel, [10.9 + n * 0.47, 26.35, -2.95])
  )
  const feed = disc(0.55, 0.3, paint.steel, [17.9, 25.85, -0.8])
  const lamp = disc(0.18, 0.2, paint.lamp, [16.6, 25.85, -0.8])
  return assembly(
    block([9.8, 2.4, 6.3], 0.6, paint.navy, [14.2, 23.9, -3]),
    block([9.5, 0.24, 6], 0.1, paint.dark, [14.2, 25.1, -3]),
    block([9.8, 0.8, 6.3], 0.38, paint.navy, [14.2, 25.5, -3]),
    block([7.6, 0.4, 0.9], 0.15, paint.dark, [14.2, 25.85, -2.4]),
    block([7.4, 0.5, 0.35], 0.12, paint.steel, [14.2, 26, -3.05]),
    ...teeth,
    feed,
    lamp,
    receiptPaper()
  )
}
