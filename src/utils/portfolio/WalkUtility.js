import { clientLook } from './ClientLookUtility.js'
import { placeOf, tradeOf } from './WorkUtility.js'
import { WALK, POOR_HEADERS } from '../../constants/portfolio/WalkConstants.js'

/** The client a case study hands over to: the next stop, and the first again after the last. */
export function nextOnWalk(slug) {
  return WALK[(WALK.findIndex(project => project.slug === slug) + 1) % WALK.length]
}

/** What they do and where, as one phrase. A studio product says so, never passing for a client. */
export function whatAndWhere(project) {
  const place = project.kind === 'product' ? 'studio product' : placeOf(project)
  return [tradeOf(project), place].filter(Boolean).join(', ')
}

function colours(ground, ink, accent, onAccent) {
  return {
    '--tu-ground': ground,
    '--tu-ink': ink,
    '--tu-soft': ink,
    '--tu-line': `color-mix(in srgb, ${ink} 35%, transparent)`,
    '--tu-act': accent,
    '--tu-act-ink': onAccent,
    '--tu-act-hi': ink,
    '--tu-act-hi-ink': ground,
    color: ink,
  }
}

/** A client's own colours, under the names every shared piece reads. */
export function worldOf(project) {
  const { ground, ink, accent, onAccent } = clientLook(project)
  return colours(ground, ink, accent, onAccent)
}

/** The class that starts a client's picture under their header, for a site that needs it. */
export const cropOf = project =>
  POOR_HEADERS.includes(project.displayUrl) ? 'is-under-header' : ''

const channels = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16))

const isColour = hex => Math.max(...channels(hex)) - Math.min(...channels(hex)) > 40

/** The client's loudest colour as the ground: their button's, or their own ground when the button is black or white. */
export function loudOf(project) {
  const { ground, ink, accent, onAccent } = clientLook(project)
  return isColour(accent)
    ? colours(accent, onAccent, onAccent, accent)
    : colours(ground, ink, ink, ground)
}
