/**
 * `attrs` carries the data-ground the CSS keys its palette on; spread it beside the classes so they agree.
 * Lay items out through `@components/Mesh`, or a count that doesn't fill the last row draws empty boxes.
 */
const DARK_CLASSES = {
  section: 'border-hair bg-bg text-ink',
  rule: 'border-hair',
  ruleStrong: 'border-hair-strong',
  shell: 'edge overflow-hidden bg-bg',
  mesh: '-ml-px -mt-px grid',
  cell: 'border-hair border-l border-t',
  surface: 'bg-bg',
  title: 'text-ink',
  body: 'text-ink-soft',
  meta: 'text-ink-faint',
  wash: 'hover:bg-[color:var(--wash-ink)]',
}

const PAPER_CLASSES = {
  section: 'border-hair-paper bg-paper',
  rule: 'border-hair-paper',
  ruleStrong: 'border-hair-paper-strong',
  shell: 'edge overflow-hidden bg-paper',
  mesh: '-ml-px -mt-px grid',
  cell: 'border-hair-paper border-l border-t',
  surface: 'bg-paper',
  title: 'text-ink-paper',
  body: 'text-paper-soft',
  meta: 'text-paper-faint',
  wash: 'hover:bg-[color:var(--wash-paper)]',
}

export const GROUNDS = {
  paper: {
    attrs: {},
    ...PAPER_CLASSES,
  },
  sheet: {
    attrs: { 'data-ground': 'paper' },
    ...PAPER_CLASSES,
  },
  dark: {
    attrs: { 'data-ground': 'dark' },
    ...DARK_CLASSES,
  },
  band: {
    attrs: { 'data-ground': 'band' },
    ...DARK_CLASSES,
  },
}

/** Turned inward: the cell sits in a clipping shell that would cut an outer ring in half. */
export const CELL_FOCUS =
  'peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2'

/** Shared by every form on paper so they all match in size. */
export const FIELD_LABEL = 'mb-2 block text-[14px] font-medium leading-[1.4] text-ink-soft'

export const FIELD_FAULT = 'mt-2 text-[14px] leading-snug text-[color:var(--danger-on-paper)]'
