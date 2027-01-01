import { artwork, assembly, block, write } from '@utils/register/RegisterPartUtility'
import { dishedLabel, frame, keycap } from '@utils/register/RegisterShapeUtility'

const INK = '#071a3d'
const ROW = 4.8
const KEY_HEIGHT = 1.6
const DIGITS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '00', '.']

function key({ at: [x, z], size: [width, depth], paint, words, color = INK, type = 1.9 }) {
  const face = [width - 0.9, depth - 0.9]
  const label = artwork(
    face,
    (pen, w, h) => write(pen, words, w / 2, h / 2, { size: type, color }),
    [x, 0.62 + KEY_HEIGHT, z]
  )
  label.geometry = dishedLabel(face)
  label.rotation.x = -Math.PI / 2
  return [keycap([width, KEY_HEIGHT, depth], paint, [x, 0.6 + KEY_HEIGHT / 2, z]), label]
}

/** The sloped deck of keys, its top at the register's own angle. */
export function keyboard(paint) {
  const digits = DIGITS.flatMap((words, n) =>
    key({
      at: [-4.6 + (n % 3) * 4.3, -7.2 + Math.floor(n / 3) * ROW],
      size: [3.9, 4.3],
      paint: paint.white,
      words,
      type: 2,
    })
  )
  const asks = ['Call', 'Book', 'Order', 'Quote'].flatMap((words, n) =>
    key({
      at: [-12.9, -7.2 + n * ROW],
      size: [8.4, 4.3],
      paint: paint.blue,
      words,
      color: '#fff',
    })
  )
  const rim = frame([37.4, 21.4], 0.7, 0.9, paint.steel, [0, 0, 0.1])
  rim.rotation.x = -Math.PI / 2
  const deck = assembly(
    block([36.8, 0.7, 20.8], 0.2, paint.well, [0, 0.1, 0.1]),
    rim,
    ...digits,
    ...asks,
    ...key({ at: [12.6, -7.2], size: [8.8, 4.3], paint: paint.white, words: 'Clear' }),
    ...key({ at: [12.6, -2.4], size: [8.8, 4.3], paint: paint.white, words: 'Total' }),
    ...key({ at: [12.6, 4.8], size: [8.8, 9.1], paint: paint.yellow, words: 'Paid', type: 2.7 })
  )
  deck.rotation.x = Math.atan2(9, 21)
  return deck
}
