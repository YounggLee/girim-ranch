'use client'
import { useEffect } from 'react'

// The kit's scripts change the DOM (nav sheet, action bar, moments), so they load only after React has hydrated.
export function KitScripts() {
  useEffect(() => {
    for (const src of ['/assets/system.js', '/assets/motion/motion.js', '/assets/layout/layout.js']) {
      if (document.querySelector(`script[src="${src}"]`)) continue
      const s = document.createElement('script')
      s.type = 'module'
      s.src = src
      document.body.append(s)
    }
  }, [])
  return null
}
