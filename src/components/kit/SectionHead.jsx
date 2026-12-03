import { TYPE } from '../../constants/kit/KitStyleConstants'
import { TextLink } from './TextLink'

/** A section's heading, with a link across from it when there is one. */
export function SectionHead({ title, link, className = '' }) {
  return (
    <div
      className={`mb-10 flex flex-col gap-6 sm:mb-14 sm:flex-row sm:items-end sm:justify-between ${className}`.trim()}
    >
      <div className="max-w-[720px]">
        <h2 className={TYPE.h2}>{title}</h2>
      </div>
      {link && <TextLink to={link.to} href={link.href} label={link.label} />}
    </div>
  )
}
