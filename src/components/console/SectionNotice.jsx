import { Panel } from './Panel'
import { readable } from '@utils/console/ReadableUtility'

/** A card saying why a section has nothing to show. */
export function SectionNotice({ children, area }) {
  return (
    <Panel title="Nothing to Show" area={area}>
      <p className="px-5 py-10 text-center text-[13px] text-paper-soft">{readable(children)}</p>
    </Panel>
  )
}
