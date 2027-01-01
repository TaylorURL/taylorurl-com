import { QUESTIONS } from '../../constants/enquiries/QuestionConstants.js'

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
