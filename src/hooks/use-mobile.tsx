"use client"

import * as React from "react"

const MOBILE_BREAKPOINT = 768

/**
 * A hook to determine if the current viewport is a mobile device.
 * It safely handles server-side rendering by defaulting to `false` and
 * updating only on the client after hydration.
 */
export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(false)

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
    
    // Function to update the state based on the media query
    const checkIsMobile = (event: MediaQueryList | MediaQueryListEvent) => {
      setIsMobile(event.matches)
    }

    // Set the initial value on the client after the component mounts
    checkIsMobile(mql);

    // Add the event listener for changes
    mql.addEventListener("change", checkIsMobile)

    // Clean up the event listener on component unmount
    return () => {
      mql.removeEventListener("change", checkIsMobile)
    }
  }, [])

  return isMobile
}
