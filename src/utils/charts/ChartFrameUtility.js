/** With `fill` the chart fills its card; without it, the token's fixed height (phones). */
export function frame(fill, height) {
  return fill ? { className: 'h-full min-h-0 w-full' } : { style: { height } }
}
