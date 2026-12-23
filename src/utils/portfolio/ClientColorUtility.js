import { clientLook } from '@constants/portfolio/ClientLookConstants'

/** A client's own colors as the names every shared piece reads, for a section's `style`. */
export function clientColors(project) {
  const { ground, ink, accent, onAccent } = clientLook(project)
  return {
    '--tu-ground': ground,
    '--tu-ink': ink,
    '--tu-soft': ink,
    '--tu-act': accent,
    '--tu-act-ink': onAccent,
    '--tu-act-hi': ink,
    '--tu-act-hi-ink': ground,
    '--accent': ink,
    color: ink,
  }
}
