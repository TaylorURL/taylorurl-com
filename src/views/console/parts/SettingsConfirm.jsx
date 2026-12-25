import { QUIET } from '../../../constants/console/ConsoleTokenConstants'
import { DANGER } from '../../../constants/console/SettingsTokenConstants'

export function SettingsConfirm({ prompt, label, onConfirm, onCancel, busy, held }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-[color:var(--danger-hairline)] bg-[color:var(--danger-wash)] px-5 py-3">
      <p className="max-w-[30rem] text-[13px] leading-relaxed text-[color:var(--danger-ink-on-wash)]">
        {prompt}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={DANGER} onClick={onConfirm} disabled={busy || held}>
          {label}
        </button>
        <button type="button" className={QUIET} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </div>
  )
}
