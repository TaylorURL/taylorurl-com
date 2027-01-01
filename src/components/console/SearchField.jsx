import { Search } from 'lucide-react'

export function SearchField({ label, placeholder, value, onChange }) {
  return (
    <label className="console-search">
      <Search strokeWidth={2.2} aria-hidden="true" />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
      />
    </label>
  )
}
