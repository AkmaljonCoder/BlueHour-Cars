import { Suspense, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { isPhone, useReducedMotion } from '../env'
import { useStore } from '../store'
import { HEADING, live } from './live'
import CameraRig, { FOV } from './CameraRig'
import Car from './Car'
import Effects from './Effects'
import { LabelDriver, LabelLayer } from './Labels'
import Showroom, { Shadow } from './Showroom'

const TURN_SPEED = 0.16 // radians per second
const FULL_TURN = Math.PI * 2

// Slow devices step down this list: resolution, ambient occlusion, bloom, particles.
const QUALITY = [
  { scale: 1, ao: true, bloom: true, dust: true },
  { scale: 0.8, ao: true, bloom: true, dust: true },
  { scale: 0.65, ao: true, bloom: true, dust: true },
  { scale: 0.65, ao: false, bloom: true, dust: true },
  { scale: 0.65, ao: false, bloom: false, dust: true },
  { scale: 0.65, ao: false, bloom: false, dust: false },
]

function Turntable({ view, turning, reduced, children }) {
  const group = useRef(null)
  const invalidate = useThree((s) => s.invalidate)
  const resetTick = useStore((s) => s.resetTick)
  const speed = useRef({ value: 0 })

  useEffect(() => {
    live.turntable = group.current
    return () => { live.turntable = null }
  }, [])

  useEffect(() => {
    const tween = gsap.to(speed.current, { value: turning ? TURN_SPEED : 0, duration: turning ? 1.5 : 0.5, onUpdate: invalidate })
    return () => tween.kill()
  }, [turning, invalidate])

  // Entering the car page or resetting the view turns the car back to its resting angle.
  useEffect(() => {
    if (view === 'home' && !reduced) {
      live.headingTarget = null
      return
    }
    speed.current.value = 0
    live.headingTarget = HEADING
    const { rotation } = group.current
    const tween = gsap.to(rotation, {
      y: HEADING + Math.round((rotation.y - HEADING) / FULL_TURN) * FULL_TURN,
      duration: reduced ? 0 : 1.8,
      delay: reduced ? 0.25 : 0,
      ease: 'power2.inOut',
      onUpdate: invalidate,
      onComplete: () => { live.headingTarget = null },
    })
    return () => tween.kill()
  }, [view, resetTick, reduced, invalidate])

  useFrame((_, delta) => {
    if (live.headingTarget === null && !useStore.getState().paused) {
      group.current.rotation.y += speed.current.value * Math.min(delta, 0.05)
    }
  }, -2)
  return <group ref={group} rotation-y={HEADING}>{children}</group>
}

export default function Stage({ view, car }) {
  const reduced = useReducedMotion()
  const labels = useRef(null)
  const [level, setLevel] = useState(0)
  const [scrolledPast, setScrolledPast] = useState(false)
  const { phase, paused, rotating } = useStore()
  // While hidden (company page), keep the last view so nothing moves unseen.
  const [shown, setShown] = useState(view || 'home')
  if (view && view !== shown) setShown(view)

  useEffect(() => {
    const onScroll = () => setScrolledPast(window.scrollY > window.innerHeight)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const quality = QUALITY[level]
  const dpr = Math.min(window.devicePixelRatio || 1, isPhone ? 1.5 : 2) * quality.scale
  const visible = Boolean(view) && !scrolledPast
  const turning = shown === 'home' ? !reduced : rotating && !paused
  const floating = phase === 'open' && !reduced
  const continuous = visible && !paused && (turning || phase === 'moving' || floating)

  return (
    <>
      <Canvas
        dpr={dpr}
        frameloop={!visible ? 'never' : continuous ? 'always' : 'demand'}
        camera={{ fov: FOV, near: 0.1, far: 80 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        onPointerMissed={() => useStore.getState().selected && useStore.getState().select(null)}
      >
        <CameraRig view={shown} reduced={reduced} />
        <Showroom />
        <Turntable view={shown} turning={turning} reduced={reduced}>
          <Shadow src={car.shadow} />
          <Suspense fallback={null}>
            <Car key={car.slug} car={car} moving={Boolean(view)} dust={quality.dust} />
          </Suspense>
        </Turntable>
        <LabelDriver car={car} layer={labels} />
        <Effects ao={quality.ao} bloom={quality.bloom} />
        {/* Only measured while frames are continuous; otherwise idle time looks like a slow device. */}
        {continuous && level < QUALITY.length - 1 && (
          <PerformanceMonitor onDecline={() => setLevel((l) => Math.min(l + 1, QUALITY.length - 1))} />
        )}
      </Canvas>
      <LabelLayer car={car} layer={labels} />
    </>
  )
}
