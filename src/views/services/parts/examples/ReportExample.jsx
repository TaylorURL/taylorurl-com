const REPORT = [
  { to: 'A plant manager', about: 'Their own plant, against last week' },
  { to: 'A regional manager', about: 'Every plant in the region, side by side' },
  { to: 'The fleet manager', about: 'Which mixers are down, and since when' },
]

/** One weekly report, cut to what each person who gets it is there for. */
export default function ReportExample() {
  return (
    <div className="tu-sv-report">
      <p>
        <b>Weekly report</b> An example, sent by role
      </p>
      <ul>
        {REPORT.map(({ to, about }) => (
          <li key={to}>
            <span>To</span> <b>{to}</b>
            <mark>{about}</mark>
          </li>
        ))}
      </ul>
    </div>
  )
}
