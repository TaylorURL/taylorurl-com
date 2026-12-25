import { CONTROL_H, MONO_LABEL } from './ConsoleTokenConstants'

export const DANGER = `${MONO_LABEL} ${CONTROL_H} inline-flex cursor-pointer touch-manipulation items-center justify-center rounded-[var(--console-radius-sm)] border border-[color:var(--danger-hairline)] px-3.5 text-[color:var(--danger-on-paper)] transition-colors duration-150 hover:bg-[color:var(--danger-wash)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40`
// Long lines and wide labels are hard to read, so text and fields cap their width inside the card.
export const HINT = 'max-w-[34rem] text-[13px] leading-relaxed text-paper-soft'
export const BODY = 'flex flex-col gap-4 px-5 py-4'
