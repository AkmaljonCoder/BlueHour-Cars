import { useEffect, useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import { useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useStore } from '../store'
import { HEADING, carHeading, live } from './live'

export const FOV = 26
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
const UP = new THREE.Vector3(0, 1, 0)
const MAX_POLAR = 1.54 // just above the floor
const LIMIT = new THREE.Box3(new THREE.Vector3(-2.4, 0.3, -3.2), new THREE.Vector3(2.4, 3.2, 3.2))

const { clamp, lerp } = THREE.MathUtils
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

const corners = ({ min, max }) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
  new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z))

const directionOf = (azimuth, polar) => new THREE.Vector3().setFromSphericalCoords(1, polar, azimuth)

// Shortest distance from which all points fit inside the given share of the screen.
function fitDistance(points, target, azimuth, polar, aspect, shareX, shareY) {
  const back = directionOf(azimuth, polar)
  const right = new THREE.Vector3().crossVectors(UP, back).normalize()
  const up = new THREE.Vector3().crossVectors(back, right)
  const v = new THREE.Vector3()
  return Math.max(...points.map((p) => {
    v.copy(p).sub(target)
    return v.dot(back) + Math.max(Math.abs(v.dot(right)) / (TAN * aspect * shareX), Math.abs(v.dot(up)) / (TAN * shareY))
  }))
}

// A pose: camera position around a target, plus shift = how far the picture moves up (share of height).
// short: little screen height, so the car moves up to leave room for the text and buttons.
function overview(view, aspect, short) {
  const tall = aspect < 1
  const home = view === 'home'
  const distance = Math.max(home ? 9.2 : 9.4, (home ? 6.2 : 5.9) / (2 * TAN * aspect)) * (short && !tall ? 1.2 : 1)
  const heading = home ? 0 : carHeading() - HEADING
  return {
    r: distance,
    azimuth: heading + (home ? 0 : -0.4),
    polar: Math.PI / 2 - (home ? 0.045 : 0.22),
    x: 0, y: 0.6, z: 0,
    shift: (home ? (tall ? 0.1 : 0.09) : (tall ? 0.08 : 0.05)) + (short ? (tall ? 0.09 : 0.08) : 0),
  }
}

function exploded(aspect, short) {
  const tall = aspect < 1
  const target = new THREE.Vector3(0, 1.55, 0)
  const azimuth = carHeading() + (tall ? -0.3 : -0.98)
  const polar = Math.PI / 2 - (tall ? 0.6 : 0.24)
  const points = [...live.parts.values()].flatMap((part) => corners(part.box)).map((p) => p.applyAxisAngle(UP, carHeading()))
  const r = fitDistance(points, target, azimuth, polar, aspect, tall ? 0.95 : 0.66, tall ? (short ? 0.36 : 0.5) : short ? 0.66 : 0.78)
  return { r, azimuth, polar, x: 0, y: target.y, z: 0, shift: tall ? (short ? 0.13 : 0.1) : short ? 0.08 : 0.03 }
}

// Looks at one part from the nearest side where nothing stands in front of it.
function closeUp(id, camera, aspect) {
  const heading = carHeading()
  const part = live.parts.get(id)
  const points = corners(part.box).map((p) => p.applyAxisAngle(UP, heading))
  const target = part.box.getCenter(new THREE.Vector3()).applyAxisAngle(UP, heading)
  const now = Math.atan2(camera.position.x - target.x, camera.position.z - target.z)
  const others = [...live.parts].filter(([other]) => other !== id)
  const ray = new THREE.Ray()
  // Test the middle and all corners of the part, in car space.
  const middle = part.box.getCenter(new THREE.Vector3())
  const probes = [middle, ...corners(part.box).map((p) => p.lerp(middle, 0.2))]
  const eye = new THREE.Vector3()
  const hit = new THREE.Vector3()
  let best = null
  for (const elevation of [0.25, 0.55, 0.9]) {
    for (let i = 0; i < 16; i++) {
      const step = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (Math.PI / 8)
      const azimuth = now + step
      const polar = Math.PI / 2 - elevation
      const r = Math.max(2.4, fitDistance(points, target, azimuth, polar, aspect, aspect < 1 ? 0.7 : 0.5, 0.5))
      eye.copy(directionOf(azimuth - heading, polar)).multiplyScalar(r).add(middle)
      let blocked = 0
      for (const probe of probes) {
        ray.origin.copy(eye)
        ray.direction.copy(probe).sub(eye).normalize()
        const reach = probe.distanceTo(eye)
        for (const [, o] of others) {
          if (o.box.containsPoint(eye)) blocked += 1
          else if (!o.box.containsPoint(probe) && ray.intersectBox(o.box, hit) && hit.distanceTo(eye) < reach) blocked += 1
        }
      }
      const cost = blocked * 0.5 + Math.abs(step) * 0.3 + elevation * 0.6
      if (!best || cost < best.cost) best = { cost, r, azimuth, polar }
    }
  }
  return { r: best.r, azimuth: best.azimuth, polar: best.polar, x: target.x, y: Math.max(target.y, 0.3), z: target.z, shift: aspect < 1 ? 0.17 : 0.02 }
}

export default function CameraRig({ view, reduced }) {
  const { camera, gl, invalidate, size } = useThree()
  const aspect = size.width / size.height
  const short = size.height < (aspect < 1 ? 700 : 500)
  const controls = useRef(null)
  const shift = useRef(0)
  const lastKey = useRef(null)
  const open = useStore((s) => s.open)
  const focus = useStore((s) => (s.phase === 'open' ? s.selected : null))
  const ready = useStore((s) => s.status === 'ready')
  const resetTick = useStore((s) => s.resetTick)

  useLayoutEffect(() => {
    const showExploded = view === 'car' && open && ready && live.parts
    const pose = !showExploded ? overview(view, aspect, short)
      : focus && live.parts.has(focus) ? closeUp(focus, camera, aspect) : exploded(aspect, short)
    const key = [view, showExploded ? 'open' : 'closed', showExploded && focus, resetTick].join()
    const first = lastKey.current === null || lastKey.current === key
    lastKey.current = key

    const c = controls.current
    const set = (p) => {
      c.target.set(p.x, p.y, p.z)
      camera.position.setFromSphericalCoords(p.r, p.polar, p.azimuth).add(c.target)
      camera.lookAt(c.target)
      shift.current = p.shift
      camera.setViewOffset(size.width, size.height, 0, p.shift * size.height, size.width, size.height)
      invalidate()
    }
    const fade = gl.domElement
    const limits = () => {
      c.minDistance = focus ? 1.6 : 4
      c.maxDistance = Math.max(pose.r * 1.25, 12)
    }
    if (first) {
      limits()
      set(pose)
      fade.style.opacity = 1
      return
    }
    if (reduced) {
      const swap = gsap.timeline()
        .to(fade, { opacity: 0, duration: 0.25 })
        .add(() => { limits(); set(pose) })
        .to(fade, { opacity: 1, duration: 0.35 }, '+=0.05')
      return () => swap.kill()
    }

    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(c.target))
    const start = { r: from.radius, polar: from.phi, azimuth: from.theta, x: c.target.x, y: c.target.y, z: c.target.z, shift: shift.current }
    const turnBy = wrap(pose.azimuth - start.azimuth)
    c.minDistance = 0.5
    c.maxDistance = Infinity
    const step = { u: 0 }
    const now = {}
    const tween = gsap.to(step, {
      u: 1,
      duration: focus ? 1.4 : view === 'car' && open ? 3 : 1.9,
      ease: 'power2.inOut',
      onUpdate: () => {
        for (const k in start) now[k] = lerp(start[k], pose[k], step.u)
        now.azimuth = start.azimuth + turnBy * step.u
        set(now)
      },
      onComplete: limits,
    })
    // The visitor's own movement always wins over an automatic one.
    const stop = () => { tween.kill(); limits() }
    c.addEventListener('start', stop)
    const unsubscribe = useStore.subscribe((s) => tween.paused(s.paused))
    return () => { tween.kill(); unsubscribe(); c.removeEventListener('start', stop) }
  }, [view, open, focus, ready, resetTick, aspect, size.width, size.height, reduced, camera, gl, invalidate])

  useEffect(() => {
    const spherical = new THREE.Spherical()
    live.nudge = (azimuth, polar, zoom) => {
      const c = controls.current
      if (!c?.enabled) return
      c.dispatchEvent({ type: 'start' })
      spherical.setFromVector3(camera.position.clone().sub(c.target))
      spherical.theta += azimuth
      spherical.phi = clamp(spherical.phi + polar, c.minPolarAngle, c.maxPolarAngle)
      spherical.radius = clamp(spherical.radius * zoom, c.minDistance, c.maxDistance)
      camera.position.setFromSpherical(spherical).add(c.target)
      invalidate()
    }
    return () => { live.nudge = null }
  }, [camera, invalidate])

  return (
    <OrbitControls
      ref={controls}
      enabled={view === 'car'}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.6}
      zoomSpeed={0.7}
      minPolarAngle={0.25}
      maxPolarAngle={MAX_POLAR}
      onChange={() => {
        // Keep the car in view when panning, moving camera and target together.
        const { target } = controls.current
        const before = target.clone()
        LIMIT.clampPoint(target, target)
        camera.position.add(target).sub(before)
      }}
    />
  )
}
