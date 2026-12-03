import { CheckList } from '@components/kit/CheckList'
import { TYPE } from '@constants/kit/KitStyleConstants'

/**
 * What a check reads, shown until a run starts and `CheckProgress` replaces it.
 *
 * @param {object} props
 * @param {string} props.title The list's heading.
 * @param {string[]} props.items One line for each thing the check reads.
 * @param {string} [props.note] What the check leaves out.
 */
export default function CheckScope({ title, items, note }) {
  return (
    <div className="grid gap-x-12 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <h2 className={TYPE.h3}>{title}</h2>
      <div>
        <CheckList
          items={items}
          className="sm:grid sm:grid-cols-2 sm:gap-x-10 sm:gap-y-3.5 sm:space-y-0"
        />
        {note && <p className={`${TYPE.small} mt-5`}>{note}</p>}
      </div>
    </div>
  )
}
