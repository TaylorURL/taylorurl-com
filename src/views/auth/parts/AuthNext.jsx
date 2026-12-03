import { CheckList } from '@components/kit/CheckList'
import { TYPE } from '@constants/kit/KitStyleConstants'

// The three asks listed here must match the ones seeded into every new project's tracker.

const STEPS = [
  {
    title: 'Your payment is in',
    body: 'The build is paid for and the monthly starts today, on the same card.',
  },
  {
    title: 'Your build opens',
    body: 'Set a password from the emailed link and your console is there, with your project already on it.',
  },
  {
    title: 'Three things to start',
    body: 'Your logo, your words, and photographs of your own work if you have them.',
  },
]

export default function AuthNext({ business }) {
  return (
    <div className="max-w-[30rem]">
      <h2 className={TYPE.h3}>
        {business ? `The build for ${business} is open.` : 'Your build is open.'}
      </h2>
      <CheckList items={STEPS} className="mt-6" />
    </div>
  )
}
