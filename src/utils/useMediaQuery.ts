import { useEffect, useState } from 'react'

/**
 * Subscribe to a CSS media query.
 *
 * Reading `window.innerWidth` inside a resize listener misses the cases that
 * matter on a phone — rotation, the address bar collapsing, a keyboard opening
 * — so the layout follows the same breakpoint the stylesheet does.
 */
export const useMediaQuery = (query: string): boolean => {
  const [matches, setMatches] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches,
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mql = window.matchMedia(query)
    const onChange = (e: MediaQueryListEvent) => setMatches(e.matches)
    setMatches(mql.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])

  return matches
}

/** Tailwind's `lg` breakpoint — where the sidebar stops being a drawer. */
export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)')
