// The typed text lives in the page, so a search survives switching views.
export function AdminSearchBar({ label, placeholder, value, onChange }) {
  return (
    <div className="border-hair-paper border-b px-5 py-2.5">
      <label className="block">
        <span className="sr-only">{label}</span>
        <input
          type="search"
          value={value}
          onChange={event => onChange(event.target.value)}
          placeholder={placeholder}
          className="console-field"
        />
      </label>
    </div>
  )
}
