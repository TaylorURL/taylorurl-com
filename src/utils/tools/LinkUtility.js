/** What was typed as a full link: `https://` is added unless it already names its own kind. */
export function linkFrom(typed) {
  const text = typed.trim()
  if (!text) return ''
  return /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`
}
