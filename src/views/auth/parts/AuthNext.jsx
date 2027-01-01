import RegisterScene from './RegisterScene'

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
    <RegisterScene title={business ? `The build for ${business} is open.` : 'Your build is open.'}>
      <ol className="tu-auth-next">
        {STEPS.map(({ title, detail }) => (
          <li key={title}>
            <b>{title}</b>
            {detail}
          </li>
        ))}
      </ol>
    </RegisterScene>
  )
}
