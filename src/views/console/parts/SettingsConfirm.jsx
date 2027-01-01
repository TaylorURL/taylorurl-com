export function SettingsConfirm({ prompt, label, onConfirm, onCancel, busy, held }) {
  return (
    <div
      className="mt-5 grid gap-4 rounded-[20px] bg-[color:var(--console-red)] p-5"
      data-color="red"
    >
      <p className="text-[17px] font-semibold text-[color:var(--console-white)]">{prompt}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="console-danger"
          onClick={onConfirm}
          disabled={busy || held}
        >
          {label}
        </button>
        <button type="button" className="console-quiet" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </div>
  )
}
