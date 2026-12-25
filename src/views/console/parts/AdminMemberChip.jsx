import { X } from 'lucide-react'
import { MONO_LABEL } from '../../../constants/console/ConsoleTokenConstants'

export function AdminMemberChip({ label, source, onRemove, busy }) {
  return (
    <span
      className={`${MONO_LABEL} border-hair-paper inline-flex items-center gap-1.5 rounded-sm border bg-[color:var(--paper-field)] py-1.5 pl-2.5 pr-1.5 text-ink-paper`}
      title={source === 'domain' ? 'Joined by email domain' : 'Granted by an admin'}
    >
      <span className={source === 'domain' ? 'text-paper-soft' : 'text-ink-paper'}>{label}</span>
      <button
        type="button"
        onClick={onRemove}
        disabled={busy}
        className="text-paper-faint flex h-5 w-5 cursor-pointer items-center justify-center rounded-sm transition-colors duration-150 hover:text-[color:var(--danger)] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
        <span className="sr-only">Remove {label}</span>
      </button>
    </span>
  )
}
