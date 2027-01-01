/**
 * What a check reads, shown until its report takes the place.
 *
 * @param {object} props
 * @param {string} props.title The list's heading.
 * @param {string[]} props.items One line for each thing the check reads.
 * @param {string} [props.note] What the check leaves out.
 */
export default function CheckScope({ title, items, note }) {
  return (
    <div className="tu-scope">
      <h2 className="tu-h2">{title}</h2>
      <ul>
        {items.map(item => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {note && <p>{note}</p>}
    </div>
  )
}
