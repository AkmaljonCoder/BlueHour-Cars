import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { live } from './live'
import { MOVE, axisStart } from './motion'

const COUNT = 420
const TRAILS = 3 // per part
const TAIL = 0.13 // seconds the end of a trail lags behind

// Positions are worked out on the GPU; the CPU only sends a few numbers each frame.
const dustShader = {
  vertexShader: `
    attribute vec4 aSeed;
    uniform float uClock, uAmount, uSize;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      p.x += sin(uClock * (0.10 + aSeed.x * 0.12) + aSeed.y * 6.28) * 0.35;
      p.y += sin(uClock * (0.08 + aSeed.y * 0.10) + aSeed.z * 6.28) * 0.22;
      p.z += cos(uClock * (0.09 + aSeed.z * 0.12) + aSeed.x * 6.28) * 0.35;
      p.xz *= mix(0.75, 1.0, uAmount);
      vec4 view = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * view;
      gl_PointSize = uSize * (0.5 + aSeed.w) / -view.z;
      float twinkle = 0.6 + 0.4 * sin(uClock * (0.5 + aSeed.w) + aSeed.x * 20.0);
      vAlpha = uAmount * twinkle * (0.15 + 0.5 * aSeed.w * aSeed.w);
    }`,
  fragmentShader: `
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      gl_FragColor = vec4(vec3(0.62, 0.78, 1.0) * exp(-d * d * 4.0) * vAlpha, 1.0);
    }`,
}

const trailShader = {
  vertexShader: `
    attribute vec3 aOffset, aStart;
    attribute float aTail;
    uniform float uTime;
    varying float vAlpha;
    vec3 ease(vec3 u) {
      vec3 t = clamp(u, 0.0, 1.0);
      vec3 r = 1.0 - t;
      return mix(4.0 * t * t * t, 1.0 - 4.0 * r * r * r, step(0.5, t));
    }
    void main() {
      vec3 u = (vec3(uTime - aTail * ${TAIL.toFixed(3)}) - aStart) / ${MOVE.toFixed(3)};
      float first = min(aStart.x, min(aStart.y, aStart.z));
      float travel = clamp((uTime - first) / ${(MOVE + 0.2).toFixed(3)}, 0.0, 1.0);
      vAlpha = sin(travel * 3.14159) * (1.0 - aTail) * 0.4;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position + aOffset * ease(u), 1.0);
    }`,
  fragmentShader: `
    varying float vAlpha;
    void main() { gl_FragColor = vec4(vec3(0.55, 0.75, 1.0) * vAlpha, 1.0); }`,
}

const random = (seed) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

function dustGeometry() {
  const next = random(41)
  const pos = []
  const seed = []
  for (let i = 0; i < COUNT; i++) {
    pos.push((next() - 0.5) * 7, 0.1 + next() * 3.6, (next() - 0.5) * 9)
    seed.push(next(), next(), next(), next())
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4))
  return g
}

function trailGeometry(parts) {
  const next = random(97)
  const data = { position: [], aOffset: [], aStart: [], aTail: [] }
  for (const { closedBox: { min, max }, data: part } of parts.values()) {
    if (!part.offset.some(Boolean)) continue
    const start = [0, 1, 2].map((axis) => axisStart(part, axis))
    for (let i = 0; i < TRAILS; i++) {
      const p = ['x', 'y', 'z'].map((k) => THREE.MathUtils.lerp(min[k], max[k], next()))
      for (const tail of [0, 1]) {
        data.position.push(...p)
        data.aOffset.push(...part.offset)
        data.aStart.push(...start)
        data.aTail.push(tail)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  for (const [name, values] of Object.entries(data)) {
    g.setAttribute(name, new THREE.Float32BufferAttribute(values, name === 'aTail' ? 1 : 3))
  }
  return g
}

const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }

export default function Dust({ parts, look }) {
  const group = useRef(null)
  const dust = useMemo(dustGeometry, [])
  const trails = useMemo(() => trailGeometry(parts), [parts])
  const uniforms = useMemo(() => ({
    uClock: { value: 0 }, uAmount: { value: 0 }, uSize: { value: 1 }, uTime: { value: 0 },
  }), [])
  const { size, camera } = useThree()
  useEffect(() => () => { dust.dispose(); trails.dispose() }, [dust, trails])

  useFrame(({ gl }) => {
    group.current.visible = look.current.dust > 0.001
    uniforms.uClock.value = live.clock
    uniforms.uAmount.value = look.current.dust
    uniforms.uTime.value = look.current.time
    // About 1.8 cm across at any screen size.
    uniforms.uSize.value = (0.018 * size.height * gl.getPixelRatio()) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  })
  return (
    <group ref={group} visible={false}>
      <points geometry={dust} frustumCulled={false} raycast={() => null}>
        <shaderMaterial {...dustShader} {...glow} uniforms={uniforms} />
      </points>
      <lineSegments geometry={trails} frustumCulled={false} raycast={() => null}>
        <shaderMaterial {...trailShader} {...glow} uniforms={uniforms} />
      </lineSegments>
    </group>
  )
}
