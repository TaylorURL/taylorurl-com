/**
 * Form labels and the inbox notice both read these, so rewording a field
 * cannot leave the notice describing a form that no longer exists.
 */

import { IS_SECOND_SITE } from '../site/CurrentSiteConstants.js'

const NAME = 'Name'
const EMAIL = 'Email'

export const REPLY_QUESTIONS = {
  contactMethod: 'How should I get back to you?',
  phone: 'Phone number',
}

/** Keyed by submitted field; key order is the order the notice reads them back. */
export const QUESTIONS = {
  contact: {
    name: NAME,
    email: EMAIL,
    company: IS_SECOND_SITE ? 'Company name' : 'Business name',
    projectType: 'What you need',
    contactMethod: REPLY_QUESTIONS.contactMethod,
    phone: REPLY_QUESTIONS.phone,
    message: IS_SECOND_SITE ? 'What the work has to do' : 'What the site has to do',
  },
  tools: {
    name: NAME,
    email: EMAIL,
    message: 'What you need',
    contactMethod: REPLY_QUESTIONS.contactMethod,
    phone: REPLY_QUESTIONS.phone,
    // Not asked: the tool page sends its own name.
    projectType: 'Which tool',
  },
  start: {
    name: NAME,
    company: IS_SECOND_SITE ? 'Company name' : 'Business name',
    email: EMAIL,
    phone: REPLY_QUESTIONS.phone,
    contactMethod: REPLY_QUESTIONS.contactMethod,
    projectType: 'What you need built',
    addOns: 'Add-ons',
    message: 'What the project has to do',
  },
}

/**
 * The questions one form asked; an unknown form falls back to the contact set,
 * matching how the endpoint treats it.
 *
 * @param {string} form Which form was sent.
 * @returns {object} Field to question, in the order the form asks.
 */
export function questionsFor(form) {
  return QUESTIONS[form] || QUESTIONS.contact
}
