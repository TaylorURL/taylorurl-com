import { useEffect } from 'react'

/**
 * Bands marked [data-reveal] rise in the first time they scroll into view.
 * Bands already on screen are marked shown before wa-motion is added, so the first screen never blinks.
 */
export function useScrollReveal(key) {
  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const root = document.documentElement
    const show = element => element.setAttribute('data-shown', '')
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          show(entry.target)
          observer.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.01 }
    )
    const seen = new WeakSet()
    const watch = () => {
      for (const element of document.querySelectorAll('[data-reveal]:not([data-shown])')) {
        if (seen.has(element)) continue
        seen.add(element)
        const box = element.getBoundingClientRect()
        if (box.top < window.innerHeight && box.bottom > 0) show(element)
        else observer.observe(element)
      }
    }
    watch()
    root.classList.add('wa-motion')
    const mutations = new MutationObserver(watch)
    mutations.observe(document.body, { childList: true, subtree: true })
    return () => {
      mutations.disconnect()
      observer.disconnect()
    }
  }, [key])
}
