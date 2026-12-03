import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { useMediaQuery } from '@hooks/chrome/useMediaQuery'
import { Quote } from './Quote'

// Pixels a swipe must travel to count.
const SWIPE = 40

// Quotes share one grid cell so the band never changes height. The bar's CSS animation
// (`review-hold`) is the clock, so the fill and the change cannot drift apart.
// Pauses on hover, focus, off-screen and pause. Motion starts false so prerender and first render
// agree, and reduced motion never gets a clock the stylesheet cut to zero.
export function QuoteCycle({ reviews, sentences = 1, aside = null }) {
  const [active, setActive] = useState(0)
  const [leaving, setLeaving] = useState(null)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [inView, setInView] = useState(false)
  const moves = useMediaQuery('(prefers-reduced-motion: no-preference)')
  const frame = useRef(null)
  const touch = useRef(null)
  const count = reviews.length
  const running = moves && inView && !paused && !hovered && !focused

  useEffect(() => {
    const node = frame.current
    if (!node || typeof IntersectionObserver === 'undefined') return undefined
    const watch = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.4,
    })
    watch.observe(node)
    return () => watch.disconnect()
  }, [])

  function show(index) {
    const next = (index + count) % count
    if (next === active) return
    setLeaving(active)
    setActive(next)
  }

  if (count === 0) return null

  return (
    <div
      ref={frame}
      aria-roledescription="carousel"
      aria-label="What clients say"
      onPointerEnter={event => event.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={event => event.pointerType === 'mouse' && setHovered(false)}
      onFocus={event => event.target.matches(':focus-visible') && setFocused(true)}
      onBlur={event => !event.currentTarget.contains(event.relatedTarget) && setFocused(false)}
    >
      <div
        className="grid"
        aria-live={running ? 'off' : 'polite'}
        onTouchStart={event => {
          touch.current = event.touches[0]?.clientX ?? null
        }}
        onTouchEnd={event => {
          const start = touch.current
          touch.current = null
          const end = event.changedTouches[0]?.clientX
          if (start == null || end == null || Math.abs(end - start) < SWIPE) return
          show(end < start ? active + 1 : active - 1)
        }}
      >
        {reviews.map((review, index) => {
          const state =
            index === active
              ? 'translate-y-0 opacity-100 delay-200 duration-700'
              : index === leaving
                ? '-translate-y-3 opacity-0 duration-300'
                : 'translate-y-3 opacity-0 duration-300'
          return (
            <div
              key={review.displayUrl}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${count}`}
              inert={index !== active}
              className={`transition-[opacity,transform] ease-out-soft [grid-area:1/1] ${state}`}
            >
              <Quote review={review} sentences={sentences} />
            </div>
          )
        })}
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-5">
        <div className="flex items-center gap-2">
          <div className="-ml-1.5 flex items-center" role="group" aria-label="Choose a review">
            {reviews.map((review, index) => {
              const current = index === active
              return (
                <button
                  key={review.displayUrl}
                  type="button"
                  onClick={() => show(index)}
                  aria-label={`Review ${index + 1} of ${count}, from ${review.name}`}
                  aria-current={current ? 'true' : undefined}
                  className="group flex h-8 items-center px-1.5"
                >
                  <span
                    className={`relative block h-[6px] overflow-hidden rounded-full transition-[width,background-color] duration-500 ease-out-soft ${
                      current ? 'w-10 bg-ink/15' : 'w-[6px] bg-ink-faint group-hover:bg-ink-mute'
                    }`}
                  >
                    {current && (
                      <span
                        className={`absolute inset-0 origin-left rounded-full bg-ink ${moves ? 'animate-review-hold' : ''}`}
                        style={
                          moves ? { animationPlayState: running ? 'running' : 'paused' } : undefined
                        }
                        onAnimationEnd={moves ? () => show(active + 1) : undefined}
                      />
                    )}
                  </span>
                </button>
              )
            })}
          </div>
          {moves && (
            <button
              type="button"
              onClick={() => setPaused(value => !value)}
              aria-label={paused ? 'Play the reviews' : 'Pause the reviews'}
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-mute transition-colors duration-150 hover:bg-ink/10 hover:text-ink"
            >
              {paused ? (
                <Play className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Pause className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          )}
        </div>
        {aside}
      </div>
    </div>
  )
}
