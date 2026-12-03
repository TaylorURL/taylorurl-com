import { useState } from 'react'

/**
 * Field values, field errors and a shared onChange for a short form. Editing a field clears its
 * error; the rules run again on the next send.
 * @param {object|(() => object)} initial - The starting values, keyed by each field's `name`.
 * @returns {FormFields}
 * @typedef {object} FormFields
 * @property {object} fields
 * @property {Function} setFields
 * @property {object} errors
 * @property {Function} setErrors
 * @property {(event: Event) => void} change
 */
export function useFormFields(initial) {
  const [fields, setFields] = useState(initial)
  const [errors, setErrors] = useState({})

  const change = event => {
    const { name, value } = event.target
    setFields(held => ({ ...held, [name]: value }))
    setErrors(current => {
      if (!current[name]) return current
      const rest = { ...current }
      delete rest[name]
      return rest
    })
  }

  return { fields, setFields, errors, setErrors, change }
}
