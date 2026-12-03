/* Kept apart from the kit components so that file exports only components, which lets the dev server hot-swap it.
   Sizes follow whatsapp.com; frames: https://www.figma.com/design/g9K8x6H6nU12rqQvVNKOkO */

export const TYPE = {
  hero: 'wa-words text-[44px] font-normal leading-[1] tracking-[-0.02em] text-ink sm:text-[64px] lg:text-[80px]',
  display:
    'wa-words text-[44px] font-normal leading-[1] tracking-[-0.02em] text-ink sm:text-[56px] lg:text-[72px]',
  h2: 'wa-words text-[32px] font-normal leading-[1] tracking-[-0.015em] text-ink sm:text-[44px] lg:text-[60px]',
  h3: 'text-[24px] font-normal leading-[1] tracking-[-0.01em] text-ink lg:text-[32px]',
  statement:
    'wa-words text-[24px] font-normal leading-[1] tracking-[-0.015em] text-ink sm:text-[36px] lg:text-[48px]',
  lead: 'text-[16px] leading-[22px] text-ink sm:text-[18px] sm:leading-[25px]',
  body: 'text-[16px] leading-[22px] text-ink-soft sm:text-[18px] sm:leading-[25px]',
  small: 'text-[16px] leading-[22px] text-ink-mute',
  label: 'text-[12px] font-normal leading-[1.3] text-ink-mute',
  figure: 'text-[32px] font-normal leading-none tracking-[-0.015em] text-ink sm:text-[48px]',
}

/* Styles live in src/styles/index.css under "Buttons". */
const BUTTON = 'wa-btn'

export const BUTTONS = {
  primary: `${BUTTON} wa-btn-fill`,
  secondary: `${BUTTON} wa-btn-outline`,
}

export const CARD = 'wa-card rounded-[15px] bg-[var(--card)] sm:rounded-[25px]'

export const PROSE =
  'text-[18px] leading-[1.7] text-ink-soft [&_a]:text-ink [&_a]:underline [&_a]:decoration-[color:var(--blue)] [&_a]:decoration-2 [&_a]:underline-offset-[5px] [&_h2]:mt-14 [&_h2]:text-[32px] [&_h2]:font-normal [&_h2]:leading-[1.15] [&_h2]:tracking-[-0.025em] [&_h2]:text-ink [&_h3]:mt-9 [&_h3]:text-[22px] [&_h3]:font-normal [&_h3]:leading-[1.3] [&_h3]:text-ink [&_li]:mt-2 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mt-5 [&_strong]:font-medium [&_strong]:text-ink [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-6 [&_li::marker]:text-ink-mute'
