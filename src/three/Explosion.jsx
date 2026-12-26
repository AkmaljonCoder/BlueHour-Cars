import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import { useFrame, useThree } from '@react-three/fiber'
import { useReducedMotion } from '../env'
import { useStore } from '../store'
import { live } from './live'
import { CLOSE_SPEED, DURATION, partPose } from './motion'
import { sweep } from './partMaterials'
import Dust from './Dust'

export const ROOM_LIGHT = 2.4
const FLOAT = 0.012 // metres
const pose = []
const euler = new THREE.Euler()
const turn = new THREE.Quaternion()

// One GSAP timeline holds the whole effect. It is stepped by hand each frame, so it can
// slow down, stop and turn round smoothly at any moment.
function buildTimeline(look) {
  return gsap.timeline({ paused: true, defaults: { ease: 'none' } })
    .to(look, { time: DURATION, duration: DURATION }, 0)
    .to(look, { room: 0.8, lamps: 0.12, duration: 0.55, ease: 'sine.inOut' }, 0)
    .to(look, { sweepPower: 1, duration: 0.2 }, 0.1)
    .fromTo(look, { sweepZ: 2.7 }, { sweepZ: -2.7, duration: 1, ease: 'sine.inOut' }, 0.1)
    .to(look, { sweepPower: 0, duration: 0.2 }, 0.9)
    .to(look, { dust: 1, duration: 1.2, ease: 'sine.inOut' }, 0.7)
    .to(look, { room: 3, lamps: 0.4, dust: 0.5, duration: 1.4, ease: 'sine.inOut' }, 2.6)
}

export default function Explosion({ parts, moving, dust }) {
  const reduced = useReducedMotion()
  const open = useStore((s) => s.open)
  const selected = useStore((s) => (s.phase === 'open' ? s.selected : null))
  const invalidate = useThree((s) => s.invalidate)
  const scene = useThree((s) => s.scene)
  const look = useRef({ time: 0, room: ROOM_LIGHT, lamps: 1, sweepZ: 2.7, sweepPower: 0, dust: 0 })
  const speed = useRef(0)
  const timeline = useMemo(() => buildTimeline(look.current), [])
  useEffect(() => () => { timeline.pause() }, [timeline])

  const apply = () => {
    const l = look.current
    const settled = THREE.MathUtils.smoothstep(l.time, DURATION - 0.7, DURATION)
    let i = 0
    for (const part of parts.values()) {
      partPose(part.data, l.time, pose)
      const bob = reduced ? 0 : Math.sin(live.clock * 0.9 + i++ * 1.7) * FLOAT * settled
      part.node.position.set(part.home.x + pose[0], part.home.y + pose[1] + bob, part.home.z + pose[2])
      part.node.quaternion.copy(part.homeTurn).premultiply(turn.setFromEuler(euler.set(pose[3], pose[4], pose[5])))
      for (const lamp of part.lamps) lamp.material.emissiveIntensity = lamp.full * l.lamps
    }
    scene.environmentIntensity = l.room
    sweep.uSweepZ.value = l.sweepZ
    sweep.uSweepPower.value = l.sweepPower
    if (live.turntable) sweep.uCarInverse.value.copy(live.turntable.matrixWorld).invert()
    live.time = l.time
  }

  useLayoutEffect(() => {
    live.parts = parts
    apply()
    return () => { live.parts = null }
  }, [parts])

  // Reduced motion: no flight. Stage fades the picture out and in; the parts change while it is dark.
  useEffect(() => {
    const target = open ? DURATION : 0
    if (timeline.time() === target) {
      useStore.getState().setPhase(open ? 'open' : 'closed')
      return
    }
    useStore.getState().setPhase('moving')
    invalidate()
    if (!reduced) return
    const jump = gsap.delayedCall(0.25, () => {
      timeline.time(target)
      apply()
      useStore.getState().setPhase(open ? 'open' : 'closed')
      invalidate()
    })
    return () => jump.kill()
  }, [open, reduced, timeline, invalidate])

  // Leaving the pages that show the car: put it back together unseen.
  useEffect(() => {
    if (moving || open || timeline.time() === 0) return
    timeline.time(0)
    speed.current = 0
    apply()
    useStore.getState().setPhase('closed')
  }, [moving, open, timeline])

  useEffect(() => {
    const tweens = [...parts].flatMap(([id, { uniforms }]) => [
      gsap.to(uniforms.uGlow, { value: selected === id ? 1 : 0, duration: 0.5, onUpdate: invalidate }),
      gsap.to(uniforms.uDim, { value: selected && selected !== id ? 0.22 : 1, duration: 0.5, onUpdate: invalidate }),
    ])
    return () => tweens.forEach((t) => t.kill())
  }, [selected, parts, invalidate])

  useFrame((_, rawDelta) => {
    const { paused, phase } = useStore.getState()
    if (paused) return
    const delta = Math.min(rawDelta, 0.05)
    live.clock += delta
    if (phase === 'moving' && !reduced) {
      const target = open ? 1 : -CLOSE_SPEED
      speed.current += (target - speed.current) * (1 - Math.exp(-delta * 9))
      const time = THREE.MathUtils.clamp(timeline.time() + speed.current * delta, 0, DURATION)
      timeline.time(time)
      if (time === (open ? DURATION : 0)) {
        speed.current = 0
        useStore.getState().setPhase(open ? 'open' : 'closed')
      }
    }
    apply()
  })

  return dust && !reduced ? <Dust parts={parts} look={look} /> : null
}
