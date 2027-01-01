const HUES = 5

function initialsOf(name) {
  const words = String(name || '?')
    .replace(/@.*$/, '')
    .split(/[\s._-]+/)
    .filter(Boolean)
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : ''
  return `${(words[0] || '?').charAt(0)}${last}`.toUpperCase()
}

/** Somebody's initials, on a colour their name always lands on. */
export function Avatar({ name }) {
  const hue = [...String(name || '')].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % HUES
  return (
    <span className="console-avatar" data-hue={hue} aria-hidden="true">
      {initialsOf(name)}
    </span>
  )
}
