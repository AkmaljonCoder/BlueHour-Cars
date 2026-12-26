import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { fileExists } from '../env'
import { useStore } from '../store'
import { buildPlaceholder } from './placeholder'
import { DURATION, partPose } from './motion'
import { patchMaterial } from './partMaterials'
import Explosion from './Explosion'

const LIGHTS = {
  headlights: { color: '#ffd9ae', intensity: 5 },
  taillights: { color: '#ff2b1c', intensity: 3.2 },
}

// Works the same for the placeholder and the real GLB: only part and material names matter.
// Returns Map: part id -> everything needed to move and light that part.
function prepare(root, car) {
  if (root.userData.parts) return root.userData.parts
  root.updateMatrixWorld(true)
  const parts = new Map()
  const missing = []
  for (const [id, data] of Object.entries(car.parts)) {
    const node = root.getObjectByName(id)
    if (!node) {
      missing.push(id)
      continue
    }
    root.attach(node) // offsets are in car space, whatever the hierarchy in the file
    const uniforms = { uGlow: { value: 0 }, uDim: { value: 1 } }
    const light = LIGHTS[id]
    const lamps = []
    const copies = new Map()
    const ownCopy = (material) => {
      if (!copies.has(material)) {
        const copy = material.clone()
        if (copy.name === 'paint') copy.color.set(car.paint.color)
        if (light && copy.emissive) {
          copy.emissive.set(light.color)
          copy.emissiveIntensity = light.intensity
          lamps.push({ material: copy, full: light.intensity })
        }
        patchMaterial(copy, uniforms)
        copies.set(material, copy)
      }
      return copies.get(material)
    }
    node.traverse((o) => {
      if (!o.isMesh) return
      o.userData.part = id
      o.material = Array.isArray(o.material) ? o.material.map(ownCopy) : ownCopy(o.material)
    })
    parts.set(id, { node, data, uniforms, lamps, home: node.position.clone(), homeTurn: node.quaternion.clone() })
  }
  if (missing.length) console.warn(`${car.model}: missing parts: ${missing.join(', ')}`)

  root.updateMatrixWorld(true)
  const toCar = root.matrixWorld.clone().invert()
  const pose = []
  for (const part of parts.values()) {
    part.closedBox = new THREE.Box3().setFromObject(part.node).applyMatrix4(toCar)
    partPose(part.data, DURATION, pose)
    part.box = part.closedBox.clone().translate(new THREE.Vector3(...pose)) // once open
  }
  root.userData.parts = parts
  return parts
}

function Ready({ object, car, moving, dust }) {
  const invalidate = useThree((s) => s.invalidate)
  const parts = useMemo(() => prepare(object, car), [object, car])
  useLayoutEffect(() => {
    useStore.getState().setStatus('ready')
    invalidate()
    return () => useStore.getState().setStatus('loading')
  }, [object, invalidate])

  const onClick = (event) => {
    event.stopPropagation()
    const id = event.object.userData.part
    const { phase, open, selected, select } = useStore.getState()
    if (id && open && phase === 'open' && event.delta < 6) select(selected === id ? null : id)
  }
  return (
    <>
      <primitive object={object} dispose={null} onClick={onClick} />
      <Explosion parts={parts} moving={moving} dust={dust} />
    </>
  )
}

// Moves the loading bar with the bytes that have actually arrived.
const showProgress = ({ loaded, total, lengthComputable }) => {
  const bar = document.getElementById('car-progress')
  if (bar && lengthComputable && total) bar.value = (loaded / total) * 100
}
const reportProgress = (loader) => {
  if (loader.reportsProgress) return
  loader.reportsProgress = true
  const load = loader.load.bind(loader)
  loader.load = (url, onLoad, onProgress, onError) => load(url, onLoad, showProgress, onError)
}

function GlbCar(props) {
  const { scene } = useGLTF(props.car.model, true, true, reportProgress)
  return <Ready object={scene} {...props} />
}

function PlaceholderCar(props) {
  const object = useMemo(() => buildPlaceholder(), [])
  return <Ready object={object} {...props} />
}

export default function Car(props) {
  const { model } = props.car
  const [hasGlb, setHasGlb] = useState(null)
  useEffect(() => {
    let live = true
    fileExists(model).then((ok) => live && setHasGlb(ok))
    return () => { live = false }
  }, [model])
  if (hasGlb === null) return null
  return hasGlb ? <GlbCar {...props} /> : <PlaceholderCar {...props} />
}
