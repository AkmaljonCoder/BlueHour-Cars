import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { fileExists } from '../env'
import { live } from './live'
import { DURATION } from './motion'

// Sky and floor in one cheap backdrop: near-black blue with a thin twilight glow on the horizon.
const backdrop = {
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = position;
      vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
      gl_Position = p.xyww;
    }`,
  fragmentShader: `
    varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir);
      float h = d.y;
      vec3 sky = mix(vec3(0.012, 0.022, 0.052), vec3(0.004, 0.007, 0.016), smoothstep(0.0, 0.2, h));
      vec3 ground = mix(vec3(0.009, 0.016, 0.034), vec3(0.004, 0.007, 0.015), smoothstep(0.0, 0.3, -h));
      vec3 c = mix(ground, sky, smoothstep(-0.003, 0.003, h));
      float side = 0.55 + 0.45 * dot(normalize(d.xz), normalize(vec2(-0.75, -0.65)));
      c += vec3(0.05, 0.085, 0.17) * exp(-abs(h) * 38.0) * side;
      c += vec3(0.62, 0.27, 0.12) * exp(-abs(h - 0.002) * 240.0) * side * side;
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
}

function softShadow() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const c = canvas.getContext('2d')
  c.filter = 'blur(12px)'
  c.fillStyle = 'rgba(0,0,0,.95)'
  c.beginPath()
  c.roundRect(32, 34, 64, 188, 22)
  c.fill()
  return new THREE.CanvasTexture(canvas)
}

// The baked image should cover SHADOW_SIZE metres, centred under the car, nose towards the bottom edge.
const SHADOW_SIZE = [3.6, 6.4]
export function Shadow({ src }) {
  const invalidate = useThree((s) => s.invalidate)
  const [map, setMap] = useState(softShadow)
  useEffect(() => {
    let live = true
    fileExists(src).then(async (ok) => {
      if (!ok || !live) return
      const texture = await new THREE.TextureLoader().loadAsync(src).catch(() => null)
      if (!texture || !live) return
      texture.colorSpace = THREE.SRGBColorSpace
      setMap(texture)
      invalidate()
    })
    return () => { live = false }
  }, [src, invalidate])
  // The shadow softens as the parts leave the floor.
  const material = useRef(null)
  useFrame(() => { material.current.opacity = 1 - 0.5 * (live.time / DURATION) })
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.002}>
      <planeGeometry args={SHADOW_SIZE} />
      <meshBasicMaterial ref={material} map={map} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

// A pool of light on the floor, worked out per pixel so it has no visible steps.
const pool = {
  vertexShader: `
    varying vec2 vAt;
    void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    varying vec2 vAt;
    void main() {
      float edge = 1.0 - smoothstep(0.0, 1.0, length(vAt));
      gl_FragColor = vec4(vec3(0.024, 0.042, 0.095) * edge * edge, 1.0);
      #include <colorspace_fragment>
    }`,
}

export default function Showroom() {
  return (
    <>
      <mesh renderOrder={-1} frustumCulled={false}>
        <sphereGeometry args={[1, 48, 32]} />
        <shaderMaterial {...backdrop} side={THREE.BackSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[15, 15]} />
        <shaderMaterial {...pool} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* Long strips of light, drawn once into the reflection map. */}
      <Environment frames={1} resolution={512} environmentIntensity={2.4}>
        <color attach="background" args={['#0b1428']} />
        <Lightformer form="rect" intensity={7} color="#cfe0ff" position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[1.1, 12, 1]} />
        <Lightformer form="rect" intensity={3} color="#8fb2ff" position={[3.4, 4, 0]} rotation-x={Math.PI / 2} scale={[0.35, 11, 1]} />
        <Lightformer form="rect" intensity={3} color="#8fb2ff" position={[-3.4, 4, 0]} rotation-x={Math.PI / 2} scale={[0.35, 11, 1]} />
        <Lightformer form="rect" intensity={4.5} color="#b9cfff" position={[7, 2.2, 2]} target={[0, 0.6, 0]} scale={[13, 0.8, 1]} />
        <Lightformer form="rect" intensity={3.5} color="#b9cfff" position={[-7, 2.2, 0]} target={[0, 0.6, 0]} scale={[13, 0.7, 1]} />
        <Lightformer form="rect" intensity={4.5} color="#b9cfff" position={[1, 2.6, 8]} target={[0, 0.6, 0]} scale={[14, 0.9, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#ffae78" position={[-3, 0.5, -9]} target={[0, 0.5, 0]} scale={[16, 0.4, 1]} />
      </Environment>
      <directionalLight position={[3, 4, 7]} intensity={2.2} color="#bcd0ff" />
    </>
  )
}
