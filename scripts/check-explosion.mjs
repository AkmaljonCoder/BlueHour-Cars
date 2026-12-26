// Checks that no two parts pass through each other during the exploded view.
// Every part surface is sampled on a fine grid. At each moment, cells shared by two parts are
// counted; anything beyond the contact they already have when assembled is a collision.
// It checks the placeholder. For a finished GLB, review the animation by eye as well.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { buildPlaceholder } from '../src/three/placeholder.js'
import { DURATION, partPose } from '../src/three/motion.js'
import { cars } from '../src/content/cars.js'

const CELL = 0.01
const STEPS = 48
const TOLERANCE = 12 // cells; grid rounding between touching parts
const WORKERS = 4
const car = isMainThread ? new THREE.Group() : buildPlaceholder()
car.updateMatrixWorld(true)

const samples = car.children.map((node) => {
  const seen = new Set()
  const points = []
  const [a, b, c, p] = [0, 0, 0, 0].map(() => new THREE.Vector3())
  node.traverse((mesh) => {
    if (!mesh.isMesh) return
    const pos = mesh.geometry.attributes.position
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2)
      const n = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (CELL * 0.9))
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        p.copy(a).multiplyScalar(1 - (u + v) / n).addScaledVector(b, u / n).addScaledVector(c, v / n)
        const key = p.toArray().map((x) => Math.round(x / (CELL * 0.7))).join()
        if (!seen.has(key)) { seen.add(key); points.push(p.x, p.y, p.z) }
      }
    }
  })
  return { name: node.name, home: node.position.clone(), points, box: new THREE.Box3().setFromArray(points) }
})

// Returns the number of shared cells per pair of parts at one moment.
function touching(parts, step) {
  const time = (DURATION * step) / STEPS
    const pose = []
    const cells = new Map()
    const shared = new Map()
    const placed = samples.map(({ name, home, box }) => {
      partPose(parts[name], time, pose)
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pose[3], pose[4], pose[5]))
        .setPosition(home.x + pose[0], home.y + pose[1], home.z + pose[2])
      return { m, bounds: box.clone().applyMatrix4(m).expandByScalar(CELL) }
    })
    samples.forEach(({ name, points }, id) => {
      const { m, bounds } = placed[id]
      // Only surface inside another part's bounds can touch it.
      const near = placed.filter((o, other) => other !== id && o.bounds.intersectsBox(bounds)).map((o) => o.bounds)
      if (!near.length) return
      const v = new THREE.Vector3()
      for (let i = 0; i < points.length; i += 3) {
        v.set(points[i], points[i + 1], points[i + 2]).applyMatrix4(m)
        if (!near.some((b) => b.containsPoint(v))) continue
        const key = (Math.floor(v.x / CELL) + 1024) * 4194304 + (Math.floor(v.y / CELL) + 1024) * 2048 + Math.floor(v.z / CELL) + 1024
        const owner = cells.get(key)
        if (owner === undefined) cells.set(key, id)
        else if (owner !== id) {
          const pair = `${samples[owner].name} / ${name}`
          if (!shared.has(pair)) shared.set(pair, new Set())
          shared.get(pair).add(key)
        }
      }
    })
  return [...shared].map(([pair, set]) => [pair, set.size])
}

if (!isMainThread) {
  for (const step of workerData.steps) parentPort.postMessage({ step, pairs: touching(cars[workerData.car].parts, step) })
} else {
  let failed = false
  for (const [index, { slug }] of cars.entries()) {
    const results = []
    await Promise.all(Array.from({ length: WORKERS }, (_, w) => new Promise((resolve, reject) => {
      const steps = Array.from({ length: STEPS + 1 }, (_, i) => i).filter((i) => i % WORKERS === w)
      new Worker(fileURLToPath(import.meta.url), { workerData: { car: index, steps } })
        .on('message', ({ step, pairs }) => { results[step] = pairs })
        .on('error', reject)
        .on('exit', resolve)
    })))
    if (results.filter(Boolean).length !== STEPS + 1) throw new Error('Some moments were not checked')
    const base = new Map(results[0])
    const worst = new Map()
    results.forEach((pairs, step) => {
      for (const [pair, size] of pairs) {
        const extra = size - (base.get(pair) || 0)
        if (extra > TOLERANCE && extra > (worst.get(pair)?.extra || 0)) worst.set(pair, { extra, time: (DURATION * step) / STEPS })
      }
    })
    for (const [pair, w] of worst) console.log(`${slug}: ${pair} overlap by ${w.extra} cells at ${w.time.toFixed(2)} s`)
    for (const [pair] of results[STEPS]) console.log(`${slug}: ${pair} still touching when open`)
    if (worst.size || results[STEPS].length) failed = true
  }
  console.log(failed ? 'FAILED' : `OK: no collisions in ${STEPS + 1} moments`)
  process.exitCode = failed ? 1 : 0
}
