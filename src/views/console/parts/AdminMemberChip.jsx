import { X } from 'lucide-react'

export function AdminMemberChip({ label, source, onRemove, busy }) {
  return (
    <span
      className="console-chip"
      title={source === 'domain' ? 'Joined by email domain' : 'Granted by an admin'}
    >
      <span className={source === 'domain' ? 'text-paper-soft' : undefined}>{label}</span>
      <button type="button" onClick={onRemove} disabled={busy}>
        <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        <span className="sr-only">Remove {label}</span>
      </button>
    </span>
  )
}
