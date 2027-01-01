import { SECTIONS } from '../../constants/console/ConsoleSectionConstants.js'

/** Only decides what is offered: the endpoints behind `admin` sections refuse other accounts themselves. */
export function menuSections({ signedIn, role }) {
  return SECTIONS.filter(
    section => section.menu !== false && (!section.admin || role === 'admin')
  ).map(section => ({
    ...section,
    locked: !signedIn && !section.public,
  }))
}

export function sectionHref(section) {
  return section.path ? `/console/${section.path}` : '/console'
}
