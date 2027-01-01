import { FACTS } from '../../constants/portfolio/ClientFactConstants.js'

/** The sentence for a client's site, or its full description when none is written. */
export function clientFact(project) {
  return FACTS[project.slug] ?? project.description
}
