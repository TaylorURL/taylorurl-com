import { LOOKS, PLAIN } from '../../constants/portfolio/ClientLookConstants.js'

/** The colours of a client's site, by the entry in `PORTFOLIO_PROJECTS`. */
export function clientLook(project) {
  const [ground, ink, accent, onAccent] = LOOKS[project.displayUrl] ?? PLAIN
  return { ground, ink, accent, onAccent }
}
