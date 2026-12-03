import { Badge } from './Badge'

// `aria-current` both marks the open row for screen readers and draws its highlight, so the two always agree.
export function SplitRow({ name, badge, open, onOpen, children }) {
  return (
    <li className="border-hair-paper border-t first:border-t-0">
      <button
        type="button"
        aria-current={open ? 'true' : undefined}
        onClick={onOpen}
        className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 text-left transition-colors duration-150 ease-out-soft hover:bg-[color:var(--paper-field)] aria-[current=true]:bg-[color:var(--paper-field)]"
      >
        <span className="grid min-w-0 gap-0.5">
          <span className="truncate text-[13px] font-medium text-ink-paper">{name}</span>
          <span className="text-paper-faint truncate text-[12px]">{children}</span>
        </span>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </button>
    </li>
  )
}
