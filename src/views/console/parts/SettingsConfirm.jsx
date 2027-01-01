export function SettingsConfirm({ prompt, label, onConfirm, onCancel, busy, held }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-[color:var(--danger-edge)] bg-[color:var(--danger-wash)] px-5 py-3">
      <p className="max-w-[30rem] text-[15px] leading-relaxed text-[color:var(--danger)]">
        {prompt}
      </p>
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
