import { Group } from 'three'
import { coverWith, fillRound, write } from '@utils/register/RegisterPartUtility'
import { registerMaterials } from '@utils/register/RegisterMaterialUtility'
import { cashDrawer } from './CashDrawerModel'
import { housing } from './HousingModel'
import { keyboard } from './KeyboardModel'
import { monitorStand } from './MonitorModel'
import { receiptPrinter } from './PrinterModel'

// How far a drawer comes out, and how far each part lifts away when the register is taken apart.
const DRAWER_TRAVEL = 24

/**
 * The cash register: a client's site on its screen, their price in its window, a drawer that opens.
 *
 * @returns {{
 *   group: import('three').Group,
 *   arrange: (at: { open: number, apart: number }) => void,
 *   show: (sale: { picture: CanvasImageSource, price: string, unit: string }) => void,
 *   badge: (logo: CanvasImageSource) => void,
 * }} `open` is how far the drawer is out and `apart` how far the parts are lifted away, 0 to 1.
 */
export function cashRegister() {
  const paint = registerMaterials()
  const { drawer, badge } = cashDrawer(paint)
  const deck = keyboard(paint)
  const { stand, monitor, priceWindow, screen, price } = monitorStand(paint)
  const printer = receiptPrinter(paint)
  const group = new Group()
  group.add(...housing(paint), drawer, deck, stand, printer)

  return {
    group,
    badge,
    arrange({ open, apart }) {
      drawer.position.z = DRAWER_TRAVEL * open
      monitor.position.y = 15.2 + 17 * apart
      priceWindow.position.set(0, -6 * apart, 13 * apart)
      deck.position.set(0, 18.9 + 8 * apart, 7.5 + 4 * apart)
      printer.position.set(9 * apart, 9 * apart, 4 * apart)
    },
    show({ picture, price: amount, unit }) {
      screen.redraw((pen, width, height) => {
        fillRound(pen, [0, 0, width, height], 0.2, '#fff')
        coverWith(pen, picture, width, height)
      })
      price.redraw((pen, width, height) => {
        fillRound(pen, [0, 0, width, height], 0.2, '#0a1222')
        const y = height / 2 + 0.1
        write(pen, unit, 1.1, y, { size: 1.55, color: '#a9bde0', weight: 500, align: 'left' })
        write(pen, amount, width - 1, y, { size: 3.1, color: '#ffd52e', align: 'right' })
      })
    },
  }
}
