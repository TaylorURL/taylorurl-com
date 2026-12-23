import { useEffect, useState } from 'react'

// Not followed as a link: the address would change, and a changed address counts as a page view.
function toDetails(event) {
  event.preventDefault()
  document.getElementById('name').focus({ preventScroll: true })
  document.getElementById('your-details').scrollIntoView()
}

/**
 * What has been picked so far, with the newest pick marked. Beside the tiles it is the whole list.
 * On a narrow screen it is one line held to the bottom, gone once the first box to fill in shows.
 */
export default function StartPicked({ picks, newest }) {
  const [arrived, setArrived] = useState(false)

  useEffect(() => {
    const watch = new IntersectionObserver(([box]) => setArrived(box.isIntersecting))
    watch.observe(document.getElementById('name'))
    return () => watch.disconnect()
  }, [])

  return (
    <div className={`tu-start-picked ${arrived ? 'is-done' : ''}`.trim()}>
      <div aria-live="polite">
        <p className="tu-start-count">
          <b className={newest ? 'is-new' : undefined}>{picks.length}</b> picked
        </p>
        <div className="tu-start-list">
          <h2>Picked so far</h2>
          {picks.length ? (
            <ul>
              {picks.map(name => (
                <li key={name} className={name === newest ? 'is-new' : undefined}>
                  {name}
                </li>
              ))}
            </ul>
          ) : (
            <p>Nothing yet. You can skip this.</p>
          )}
        </div>
      </div>
      <a href="#your-details" onClick={toDetails} className="tu-act is-fill">
        Your details
      </a>
    </div>
  )
}
