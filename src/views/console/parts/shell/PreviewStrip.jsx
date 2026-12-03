// A layout row, not a toast or badge: the frame does not scroll, so it stays on screen and
// holds the only way out of preview. role="status" because it is a standing condition, not an alert.
export default function PreviewStrip({ business, onLeave }) {
  return (
    <div className="console-preview" role="status">
      <span className="console-preview-mark" aria-hidden="true" />
      <p className="console-preview-line">
        You are looking at the console the way a client sees it, on a sample build for {business}.
        Nothing you do here is saved, and no real project can be reached from it.
      </p>
      <button type="button" className="console-preview-leave" onClick={onLeave}>
        Leave Preview
      </button>
    </div>
  )
}
