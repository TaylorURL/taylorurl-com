import { CheckList } from '@components/kit/CheckList'
import { Section } from '@components/kit/Section'
import { TYPE } from '@constants/kit/KitStyleConstants'

/**
 * Notes worth knowing before the file is used, as a ticked list at the foot of the tool.
 *
 * @param {{ title: string, items: Array<{ title: string, body?: string }> }} props
 */
export function ToolNotes({ title, items }) {
  return (
    <Section tight label={title} className="!pt-0">
      <h2 className={TYPE.h3}>{title}</h2>
      <CheckList
        items={items}
        className="mt-6 sm:grid sm:grid-cols-2 sm:gap-x-12 sm:gap-y-3.5 sm:space-y-0"
      />
    </Section>
  )
}
