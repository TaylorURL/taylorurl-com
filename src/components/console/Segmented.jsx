/** One choice out of a few, on a single track. */
export function Segmented({ options, value, onPick, label }) {
  return (
    <div className="console-segmented" role="group" aria-label={label}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          onClick={() => onPick(option.value)}
          aria-pressed={value === option.value}
          aria-label={option.spoken}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
