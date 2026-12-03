import { useState } from 'react'

/**
 * Field values, field errors and a shared onChange for a short form.
 * Editing a field clears its error; rules run again on the next send.
 * @param {object|(() => object)} initial - The form as it opens, keyed by each
 *   field's `name`.
 * @returns {{ fields: object, setFields: Function, errors: object, setErrors: Function,
 *   change: (event: Event) => void }}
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
