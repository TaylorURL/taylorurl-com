export function SettingsTextField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  autoComplete,
  placeholder,
  measure = 'w-full max-w-[30rem]',
}) {
  return (
    <div className={measure}>
      <label htmlFor={id} className="console-label text-paper-faint">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onChange={event => onChange(event.target.value)}
        className="console-field mt-1.5"
      />
    </div>
  )
}
