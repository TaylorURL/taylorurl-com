// Words are written per business elsewhere and filed on its row, so no
// letters are registered. `source` is never filed; it only keeps other
// chains' businesses off this one.
import { defineChain, fromRow } from 'chainwork/core'
import {
  PREVIEW_FIRST_DAYS,
  PREVIEW_LIFETIME_DAYS,
  PREVIEW_FIRST_SENDER,
} from '../../../utils/outreach/PreviewUtility.js'

const written = fromRow('letter', { version: 2 })

export default defineChain({
  id: 'preview',
  name: 'Draft preview',
  about: 'A working site in the business’s own logo and photos, and the notes that follow it.',
  source: 'preview-site',
  segments: [],
  sender: { name: PREVIEW_FIRST_SENDER },
  expiresAfter: PREVIEW_LIFETIME_DAYS,
  steps: [
    { at: 0, channel: 'email', name: 'The draft', letter: written },
    {
      at: PREVIEW_FIRST_DAYS[0],
      slug: 'second',
      channel: 'email',
      name: 'First note',
      letter: written,
    },
    {
      at: PREVIEW_FIRST_DAYS[1],
      slug: 'third',
      channel: 'email',
      name: 'Second note',
      letter: written,
    },
    {
      at: PREVIEW_FIRST_DAYS[2],
      slug: 'last',
      channel: 'email',
      name: 'Last note',
      letter: written,
    },
  ],
})
