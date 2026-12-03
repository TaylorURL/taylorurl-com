import { CheckList } from '@components/kit/CheckList'
import { CARD, TYPE } from '@constants/kit/KitStyleConstants'

export function Monthly({ items }) {
  return (
    <div className={`${CARD} h-full p-6 sm:p-8`}>
      <h3 className={`${TYPE.h3} mb-6`}>One monthly price covers it</h3>
      <CheckList items={items} />
    </div>
  )
}
