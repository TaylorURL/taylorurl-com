import { Panel } from './Panel'
import { readable } from '@utils/console/ReadableUtility'

/** A card saying why a section has nothing to show, or what its figures leave out. */
export function SectionNotice({ children, area, title = 'Nothing to Show' }) {
  return (
    <Panel title={title} area={area}>
      <p className="console-none">{readable(children)}</p>
    </Panel>
  )
}
