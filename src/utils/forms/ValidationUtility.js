// Syntax check only; each endpoint validates the address again.
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const isValidEmail = value => typeof value === 'string' && EMAIL_REGEX.test(value.trim())

export const hasMinLength = (value, min) => typeof value === 'string' && value.trim().length >= min
