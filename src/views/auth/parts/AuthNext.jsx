import { RuledList } from '@components/site/RuledList'
import Shop from './Shop'

// The three asks listed here must match the ones seeded into every new project's tracker.
const STEPS = [
  {
    title: 'Your payment is in',
    detail: 'The build is paid for and the monthly starts today, on the same card.',
  },
  {
    title: 'Your build opens',
    detail:
      'Set a password from the emailed link and your console is there, with your project already on it.',
  },
  {
    title: 'Three things to start',
    detail: 'Your logo, your words, and photographs of your own work if you have them.',
  },
]

/** Beside the password link, after a payment. */
export default function AuthNext({ business }) {
  return (
    <div className="tu-build">
      <Shop>
        <h2>{business ? `The build for ${business} is open.` : 'Your build is open.'}</h2>
      </Shop>
      <div className="tu-build-next tu-on-navy">
        <RuledList items={STEPS} />
      </div>
    </div>
  )
}
