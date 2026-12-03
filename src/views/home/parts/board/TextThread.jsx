import { CARD, TYPE } from '@constants/kit/KitStyleConstants'

export function TextThread() {
  return (
    <figure className={`${CARD} flex h-full flex-col gap-3 p-6 sm:p-8`}>
      <figcaption className={`${TYPE.h3} mb-2`}>Changes, the same day</figcaption>
      <p className="mr-10 rounded-[16px] rounded-bl-[6px] bg-white/[0.07] px-4 py-3 text-[15px] leading-[1.5] text-ink">
        Closing at 3 on Friday for the holiday. Can you put that on the site?
      </p>
      <p className="ml-10 rounded-[16px] rounded-br-[6px] bg-[var(--blue)] px-4 py-3 text-[15px] leading-[1.5] text-white">
        Done. It’s on the home page, and your Google hours match.
      </p>
    </figure>
  )
}
