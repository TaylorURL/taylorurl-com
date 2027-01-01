// Kept out of the view files so each exports only its component and hot reload keeps working.

/** The trade, as the first half of the portfolio's tagline names it. */
export function tradeOf(project) {
  return project.tagline.split('·')[0].trim()
}

/** The town or city, 'Studio product' for a studio product, or null when the entry names no place. */
export function placeOf(project) {
  if (project.kind === 'product') return 'Studio product'
  return project.town ?? project.location?.split(',')[0].trim() ?? null
}

/** What they do and where, as one phrase. */
export function whatAndWhere(project) {
  const place = placeOf(project)
  const trade = tradeOf(project)
  return place ? `${trade}, ${project.kind === 'product' ? 'my own product' : place}` : trade
}

/** The small line under a card's name: what and where. */
export function detailOf(project) {
  return [tradeOf(project), placeOf(project)].filter(Boolean).join(' · ')
}

/** Where a client site leads: its case study if it has one, the portfolio if not. */
export function studyHref(project) {
  return project.hasStudy ? `/portfolio/${project.slug}` : '/portfolio'
}

/** Drops the trailing full stop for section and card headings; page titles keep theirs. */
export function asHeading(title) {
  return title.replace(/\.$/, '')
}

/** Title case to sentence case; all-caps words such as "IDX" keep their capitals. */
export function sentenceCase(title) {
  return title
    .split(' ')
    .map((word, index) => {
      if (word.length > 1 && word === word.toUpperCase()) return word
      const lower = word.toLowerCase()
      return index === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower
    })
    .join(' ')
}

/** A list of names as a sentence says it: "A", "A and B", "A, B and C". */
export function joinNames(names) {
  if (names.length < 2) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
