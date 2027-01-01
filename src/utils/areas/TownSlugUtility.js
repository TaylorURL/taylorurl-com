/**
 * @param {string} name A town name.
 * @returns {string} The slug its page answers to, e.g. `the-woodlands`.
 */
export function townSlug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}
