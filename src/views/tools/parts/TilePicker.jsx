/**
 * One setting out of a few, as tiles over real radios, so focus and arrow keys work.
 * @param {object} props
 * @param {string} props.name - The group's name in the form.
 * @param {string} props.legend - What the group asks.
 * @param {Array<{ id: string, label: string }>} props.options - The choices, in layout order.
 * @param {string} props.current - The id of the one picked.
 * @param {(id: string) => void} props.onPick - Picks an option by its id.
 * @param {(option: object) => string} [props.describe] - A short note under an option's name.
 */
export default function TilePicker({ name, legend, options, current, onPick, describe }) {
  return (
    <fieldset className={`tu-tool-picks ${describe ? 'is-described' : ''}`.trim()}>
      <legend>{legend}</legend>
      <div>
        {options.map(option => (
          <label key={option.id} className="tu-tile">
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={option.id === current}
              onChange={() => onPick(option.id)}
              className="sr-only"
            />
            <span>
              {option.label}
              {describe && <small>{describe(option)}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
