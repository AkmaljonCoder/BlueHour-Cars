import { Component, lazy, Suspense, useEffect, useState } from 'react'
import t from '../content/en'
import { live } from '../three/live'
import { fileExists, hasWebGL } from '../env'
import { useStore } from '../store'

const Stage = lazy(() => import('../three/Stage'))

class Boundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    console.error(error)
    useStore.getState().setStatus('failed')
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function Poster({ src, hidden }) {
  const [exists, setExists] = useState(false)
  useEffect(() => {
    let live = true
    setExists(false)
    fileExists(src).then((ok) => live && setExists(ok))
    return () => { live = false }
  }, [src])
  return exists ? <img className={`poster ${hidden ? 'is-hidden' : ''}`} src={src} alt="" /> : null
}

const KEYS = {
  ArrowLeft: [-0.15, 0, 1], ArrowRight: [0.15, 0, 1], ArrowUp: [0, -0.08, 1], ArrowDown: [0, 0.08, 1],
  '+': [0, 0, 0.88], '=': [0, 0, 0.88], '-': [0, 0, 1.14],
}
const onKeyDown = (event) => {
  const move = KEYS[event.key]
  if (!move || event.target !== event.currentTarget || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  live.nudge?.(...move)
}

// With the car closed, the wheel scrolls the page; ctrl + wheel or a pinch zooms.
// In the exploded view the wheel zooms.
const keepPageScroll = (node) => {
  if (!node) return
  const onWheel = (event) => {
    if (!event.ctrlKey && !useStore.getState().open) event.stopPropagation()
  }
  node.addEventListener('wheel', onWheel, { capture: true, passive: true })
  return () => node.removeEventListener('wheel', onWheel, { capture: true })
}

// Holds the single 3D canvas. It stays mounted across routes once it has loaded,
// and the 3D code is only requested when a page first needs it.
export default function StageHost({ view, car }) {
  const [wanted, setWanted] = useState(false)
  const status = useStore((s) => s.status)
  const open = useStore((s) => s.open)
  if (view && !wanted) setWanted(true)
  const usable = hasWebGL && status !== 'failed'

  return (
    <div className="stage" data-visible={Boolean(view)}>
      {wanted && <Poster src={car.poster} hidden={usable && status === 'ready'} />}
      {wanted && usable && (
        <div
          className="stage-canvas"
          ref={keepPageScroll}
          data-open={open}
          {...(view === 'car' ? { tabIndex: 0, role: 'application', 'aria-label': t.car.canvas, onKeyDown } : { 'aria-hidden': true })}
        >
          <Boundary>
            <Suspense fallback={null}>
              <Stage view={view} car={car} />
            </Suspense>
          </Boundary>
        </div>
      )}
      {view && !usable && <p className="stage-note">{t.noWebgl}</p>}
      {view && usable && status === 'loading' && (
        <div className="loader">
          <span>{t.loading}</span>
          {/* Car.jsx writes real download progress here; until then the bar is indeterminate. */}
          <progress id="car-progress" aria-label={t.loading} max="100" />
        </div>
      )}
    </div>
  )
}
