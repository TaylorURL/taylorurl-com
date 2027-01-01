// The files and menu entry every console section must be wired into, named once here so each
// section's check says only which section it means.
import { same } from '../harness/CheckRunnerService.js'
import { read } from '../harness/FileReadService.js'

const SECTIONS = 'src/constants/console/ConsoleSectionConstants.js'

// Every file that does not register a section, as a fault naming it. `id` is its /console
// address, `key` the name its route and loader share, and `called` how a fault names it.
export function unregistered({ id, key, called }) {
  const places = [
    [SECTIONS, `id: '${id}'`],
    ['src/constants/routes/RouteConstants.js', `key: '${key}', path: '${id}'`],
    ['src/services/routes/ViewLoaderService.js', `${key}:`],
    ['vite/constants/routes/SiteRouteConstants.js', `'/console/${id}'`],
  ]
  return places
    .filter(([path, needle]) => !read(path).includes(needle))
    .map(([path]) => `${path} does not carry the ${called} section`)
}

/** A section's entry in the menu, from its id to the close of its object. */
export function sectionEntry(id) {
  const sections = read(SECTIONS)
  const entry = sections.slice(sections.indexOf(`id: '${id}'`))
  return entry.slice(0, entry.indexOf('},'))
}

/** Ends a case unless the endpoint at `path` lets in the admin role and never a bare session. */
export function asksForAdmin(path) {
  const endpoint = read(path)
  same(endpoint.includes('authorizeAdmin'), true, 'authorizeAdmin is the door')
  same(
    /authorizeAccount\s*\(/.test(endpoint),
    false,
    'no plain session check stands in for the role check'
  )
}
