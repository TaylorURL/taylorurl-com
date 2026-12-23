import { useState } from 'react'

/** A place to drop a logo, or press to choose one. */
export function FilePick({ label, onPick }) {
  const [over, setOver] = useState(false)
  const take = file => file && onPick(file)
  return (
    <label
      className={`tu-pickfile ${over ? 'is-over' : ''}`.trim()}
      onDragOver={event => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={event => {
        event.preventDefault()
        setOver(false)
        take(event.dataTransfer.files[0])
      }}
    >
      <b>{label}</b>
      <span>PNG, JPG or WebP</span>
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={event => take(event.target.files[0])}
      />
    </label>
  )
}
