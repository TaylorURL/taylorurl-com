import { Panel } from './Panel'
import { readable } from '@utils/console/ReadableUtility'

/** A block saying why a section has nothing to show, or what its figures leave out. */
export function SectionNotice({ children, title = 'Nothing to Show', color = 'yellow' }) {
  return (
    <Panel title={title} color={color}>
      <p className="max-w-[40rem] text-[18px]">{readable(children)}</p>
    </Panel>
  )
}
