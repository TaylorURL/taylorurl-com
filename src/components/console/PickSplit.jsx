/**
 * A list beside the thing picked from it. Below laptop width only one shows: the list, until
 * `open` says the reader picked something. `wide` gives the picked side the larger share.
 */
export function PickSplit({ list, children, open, wide }) {
  return (
    <div className="console-pick" data-open={Boolean(open)} data-wide={wide ? 'detail' : undefined}>
      <div className="console-pick-list">{list}</div>
      <div className="console-pick-side">{children}</div>
    </div>
  )
}
