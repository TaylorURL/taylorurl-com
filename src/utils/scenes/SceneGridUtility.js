/* Scenes are drawn on a grid of whole squares, each rectangle written as "x y w h". */

/** The same rectangle `count` times, moved by `dx` and `dy`. */
export const again = (count, dx, dy, x, y, w, h) =>
  Array.from({ length: count }, (_, i) => [x + i * dx, y + i * dy, w, h].join(' ')).join(' ')

/** One SVG path for a string of rectangles. */
export function pathOf(numbers) {
  return numbers
    .match(/\d+ \d+ \d+ \d+/g)
    .map(rect => {
      const [x, y, w, h] = rect.split(' ')
      return `M${x} ${y}h${w}v${h}h-${w}z`
    })
    .join('')
}
