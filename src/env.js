import { useSyncExternalStore } from 'react'

const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
export const useReducedMotion = () =>
  useSyncExternalStore(
    (notify) => {
      motion.addEventListener('change', notify)
      return () => motion.removeEventListener('change', notify)
    },
    () => motion.matches,
  )

export const isPhone = window.matchMedia('(pointer: coarse) and (max-width: 900px)').matches

export const hasWebGL = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return Boolean(gl)
  } catch {
    return false
  }
})()

// Optional files may not exist yet. Dev servers and SPA hosts answer missing
// files with index.html and status 200, so the content type is checked too.
const found = new Map()
export const fileExists = (url) => {
  if (!found.has(url)) {
    found.set(
      url,
      fetch(url, { method: 'HEAD' })
        .then((r) => r.ok && !(r.headers.get('content-type') || '').includes('text/html'))
        .catch(() => {
          found.delete(url)
          return false
        }),
    )
  }
  return found.get(url)
}
