/* Kept apart so a section can import a style without pulling in a component. */

// Sentence case, not small capitals: dozens of 10px labels in capitals are slow to scan.
export const MONO_LABEL = 'text-[12px] font-medium'
// Column labels never wrap, or the head grows a line when the data loads. Sticking is set in the base layer.
export const TH = `${MONO_LABEL} text-paper-faint whitespace-nowrap px-5 py-2.5 text-left`
export const CELL = 'px-5 py-3 text-[14px]'

// For tables that must fit their column: the card gutter between every column would push a wide table off the page.
export const TH_TIGHT = `${MONO_LABEL} text-paper-faint whitespace-nowrap px-3 py-2.5 text-left`
export const CELL_TIGHT = 'px-3 py-3 text-[14px]'

// Written out, not `text-left` plus `text-right`: same-specificity utilities resolve by stylesheet order, not class order.
export const TH_END = `${MONO_LABEL} text-paper-faint whitespace-nowrap pl-1 pr-3 py-2.5 text-right`
export const CELL_END = 'pl-1 pr-3 py-3 text-[14px] text-right'

// The chart reserves its height before recharts measures, so the panel does not grow when data arrives.
export const CHART_HEIGHT = {
  traffic: 220,
}

// Measured from the real rows; only the first visit uses them. Re-measure when a row gains a cell, or the page jumps on load.
export const ROW_HEIGHT = {
  plain: '40.5px',
  // Measured at 1280px as the mean row height; the shortest row left the placeholder too short. The site row is two lines.
  statusSite: '73px',
  statusIssue: '100px',
  // Measured in the 1280px console work area (the rail takes 14rem); rows are two lines, three when a routine reports a fault.
  serverRoutine: '67px',
}

// One height for every control: 36px under a pointer, 44px under a finger. The pointer type decides, since tablets are wide but touched.
export const CONTROL_H = 'min-h-[36px] [@media(pointer:coarse)]:min-h-[44px]'

export const SELECT = `${MONO_LABEL} ${CONTROL_H} border-hair-paper-strong cursor-pointer appearance-none rounded-[var(--console-radius-sm)] border bg-[color:var(--paper-field)] px-2.5 py-1 text-ink-paper transition-colors duration-150 ease-out-soft hover:border-[color:var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[color:var(--accent)]`

// The accent marks the filter that is hiding rows, so a glance finds it.
export const SELECT_ON = `${SELECT} border-[color:var(--accent)] text-accent`

export const BUTTON = `${MONO_LABEL} ${CONTROL_H} inline-flex cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-[var(--console-radius-sm)] bg-[color:var(--accent-fill)] px-3.5 text-[color:var(--on-accent)] transition-[background-color,transform] duration-150 ease-out-soft hover:bg-[color:var(--accent-fill-hi)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[color:var(--accent)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50`

export const QUIET = `${MONO_LABEL} ${CONTROL_H} text-paper-faint border-hair-paper inline-flex cursor-pointer touch-manipulation items-center gap-1.5 rounded-[var(--console-radius-sm)] border px-2.5 transition-[color,border-color,transform] duration-150 ease-out-soft hover:border-[color:var(--accent)] hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[color:var(--accent)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50`

// Shrinks only the drawing on tight rows; a pseudo-element keeps the 44px touch target.
export const QUIET_ROW = `${MONO_LABEL} text-paper-faint border-hair-paper relative inline-flex min-h-[26px] cursor-pointer touch-manipulation items-center gap-1.5 rounded-[var(--console-radius-sm)] border px-1.5 transition-[color,border-color] duration-150 ease-out-soft before:absolute before:-inset-y-2.5 before:inset-x-0 before:content-[''] hover:border-[color:var(--accent)] hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[color:var(--accent)] disabled:cursor-not-allowed disabled:opacity-50`

export const FIELD = `${CONTROL_H} border-hair-paper-strong w-full rounded-[var(--console-radius-sm)] border bg-[color:var(--paper-field)] px-2.5 py-1.5 text-[13px] text-ink-paper transition-colors duration-150 ease-out-soft placeholder:text-paper-faint focus:border-[color:var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[color:var(--accent)]`
