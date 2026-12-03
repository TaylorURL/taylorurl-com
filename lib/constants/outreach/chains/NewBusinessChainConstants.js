// Registers no letters: words are composed per lead, and leads and messages
// live in their own tables. Only the shape is declared here.
import { defineChain, fromCode } from 'chainwork/core'
import { composeFor } from '../../../utils/new-business/NewBusinessEmailUtility.js'

export default defineChain({
  id: 'new-business',
  name: 'New business',
  about: 'One letter to a company whose filing has just been recorded.',
  // Nothing files this source: leads are rows in new_business_leads.
  source: 'new-business-filing',
  segments: [],
  steps: [{ at: 0, channel: 'email', name: 'New business', letter: fromCode(composeFor) }],
})
