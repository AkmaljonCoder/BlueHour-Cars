import { useCallback, useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useStore } from '../store'
import { live } from './live'

const PITCH = 27 // pixels between labels
const PITCH_TOUCH = 40
const TOP = 84
const BOTTOM = 124
const BOTTOM_TALL = 240
const v = new THREE.Vector3()

// The label buttons and lines are plain HTML and SVG over the canvas. LabelDriver places them.
export function LabelLayer({ car, layer }) {
  const select = useStore((s) => s.select)
  return (
    <div className="labels" ref={layer}>
      <svg aria-hidden="true">
        {Object.keys(car.parts).map((id) => <g key={id} data-line={id}><polyline /><circle r="2" /></g>)}
      </svg>
      {Object.entries(car.parts).map(([id, part]) => (
        <button key={id} type="button" data-label={id} onClick={() => select(id)}>{part.label}</button>
      ))}
    </div>
  )
}

// A few hundred points spread over a part's surface, in the coordinates of its node.
function surfacePoints(part) {
  if (part.samples) return part.samples
  const samples = []
  const inverse = part.node.matrixWorld.clone().invert()
  part.node.traverse((o) => {
    if (!o.isMesh) return
    const pos = o.geometry.attributes.position
    const step = Math.max(1, Math.floor(pos.count / 150))
    const m = inverse.clone().multiply(o.matrixWorld)
    for (let i = 0; i < pos.count; i += step) samples.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m))
  })
  part.samples = samples
  return samples
}

const crosses = (a, b) => {
  const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
  const [p1, p2, p3, p4] = [[a.x, a.y], [a.ax, a.ay], [b.x, b.y], [b.ax, b.ay]]
  return side(p1, p2, p3) !== side(p1, p2, p4) && side(p3, p4, p1) !== side(p3, p4, p2)
}

// Spreads one column of labels so that none overlap, each as close to its part as possible.
function arrange(column, pitch, top, bottom) {
  column.sort((a, b) => a.ay - b.ay)
  const n = column.length
  const down = []
  const up = []
  column.forEach((item, i) => { down[i] = Math.max(item.ay, i ? down[i - 1] + pitch : top) })
  for (let i = n - 1; i >= 0; i--) up[i] = Math.min(column[i].ay, i < n - 1 ? up[i + 1] - pitch : bottom)
  const slots = column.map((_, i) => (down[i] + up[i]) / 2)
  // Slide the whole column back inside the free area if needed.
  const shift = Math.max(top - slots[0], 0) || Math.min(bottom - slots[n - 1], 0)
  const place = () => column.forEach((item, i) => { item.y = slots[i] + shift })
  place()
  for (let round = 0; round < 12; round++) {
    let swapped = false
    for (let i = 0; i < n - 1; i++) {
      if (!crosses(column[i], column[i + 1])) continue
      ;[column[i], column[i + 1]] = [column[i + 1], column[i]]
      place()
      if (crosses(column[i], column[i + 1])) {
        ;[column[i], column[i + 1]] = [column[i + 1], column[i]]
        place()
      } else swapped = true
    }
    if (!swapped) break
  }
}

// Wide screens: a column of labels on each side of the car.
function columns(items, half, width, gutter, small, pitch, bottom) {
  items.sort((a, b) => a.ax - b.ax)
  for (const [side, column] of [[-1, items.slice(0, half)], [1, items.slice(half)]]) {
    if (!column.length) continue
    const widest = Math.max(...column.map((i) => i.w))
    const edge = side < 0
      ? Math.max(gutter + widest, Math.min(...column.map((i) => i.ax)) - 48)
      : Math.min(width - gutter - widest, Math.max(...column.map((i) => i.ax)) + 48)
    for (const item of column) item.x = small ? (side < 0 ? gutter + item.w : width - gutter - item.w) : edge
    arrange(column, pitch, TOP, bottom)
    for (const item of column) {
      item.left = side < 0 ? item.x - item.w : item.x
      item.from = `${item.x - side * 4},${item.y}`
    }
  }
}

// Tall screens: two staggered rows above the car and two below, so labels never cover it.
// Lines from the outer row pass through the gaps of the inner row.
function banded(items, half, width, height) {
  items.sort((a, b) => a.ay - b.ay)
  const inner = 0.055 * height
  const bands = [
    { row: items.slice(0, half), near: Math.max(TOP + 60, Math.min(...items.map((i) => i.ay)) - inner - 22), away: -1 },
    { row: items.slice(half), near: Math.min(height - BOTTOM_TALL - 40, Math.max(...items.map((i) => i.ay)) + inner + 22), away: 1 },
  ]
  for (const { row, near, away } of bands) {
    row.sort((a, b) => a.ax - b.ax)
    row.forEach((item, i) => {
      const outer = i % 2 === 1
      const x = width * (row.length === 1 ? 0.5 : 0.17 + (0.66 * i) / (row.length - 1))
      item.left = Math.min(Math.max(x - item.w / 2, 8), width - item.w - 8)
      item.y = near + (outer ? away * 38 : 0)
      const start = item.y - away * 15
      item.from = `${x},${start}${outer ? ` ${x},${near - away * 20}` : ''}`
    })
  }
}

export function LabelDriver({ car, layer }) {
  const { camera, size } = useThree()
  const wanted = useStore((s) => s.open && s.phase === 'open' && !s.selected && !(s.rotating && !s.paused))
  const placed = useRef([])
  const timer = useRef(0)
  const lastView = useRef(new THREE.Matrix4())

  const hide = useCallback(() => {
    if (layer.current) layer.current.dataset.shown = 'false'
    placed.current = []
  }, [layer])

  const project = useCallback((part, local) => {
    v.copy(local).applyMatrix4(part.node.matrixWorld).project(camera)
    return [(v.x + 1) / 2 * size.width, (1 - v.y) / 2 * size.height, v.z]
  }, [camera, size])

  const layout = useCallback(() => {
    const root = layer.current
    if (!root || !live.parts) return
    camera.updateMatrixWorld()
    const { width, height } = size
    const small = width < 900
    const pitch = small ? PITCH_TOUCH : PITCH
    const bottom = height - (width < height ? BOTTOM_TALL : BOTTOM)
    const perSide = Math.floor((bottom - TOP) / pitch) + 1
    const all = Object.keys(car.parts).filter((id) => live.parts.has(id))
    const ids = !small && perSide * 2 >= all.length ? all : all.filter((id) => car.parts[id].main).slice(0, perSide * 2)

    const items = ids.flatMap((id) => {
      const part = live.parts.get(id)
      const node = root.querySelector(`[data-label="${id}"]`)
      const points = surfacePoints(part).map((local) => ({ local, at: project(part, local) }))
      const xs = points.map((p) => p.at[0])
      const ys = points.map((p) => p.at[1])
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2
      if (cx < 0 || cx > width || cy < 0 || cy > height) return [] // zoomed out of sight
      // The surface point nearest the middle of the part, preferring the side facing the camera.
      let best = null
      for (const p of points) {
        const cost = Math.hypot(p.at[0] - cx, p.at[1] - cy) + p.at[2] * 400
        if (!best || cost < best.cost) best = { cost, ...p }
      }
      return [{ id, part, node, local: best.local, ax: best.at[0], ay: best.at[1], w: node.offsetWidth }]
    })
    if (!items.length) return hide()

    const half = Math.ceil(items.length / 2)
    if (width < height) banded(items, half, width, height)
    else columns(items, half, width, small ? 12 : 32, small, pitch, bottom)
    for (const id of Object.keys(car.parts)) {
      const item = items.find((i) => i.id === id)
      const button = root.querySelector(`[data-label="${id}"]`)
      const line = root.querySelector(`[data-line="${id}"]`)
      button.dataset.on = line.dataset.on = Boolean(item)
      if (!item) continue
      button.style.transform = `translate(${Math.round(item.left)}px, ${Math.round(item.y)}px) translateY(-50%)`
      item.lineEl = line.querySelector('polyline')
      item.dotEl = line.querySelector('circle')
    }
    placed.current = items
    follow()
    root.dataset.shown = 'true'
  }, [car, layer, camera, size, project, hide])

  // Lines keep pointing at their part while it floats.
  const follow = () => {
    for (const { part, local, from, lineEl, dotEl } of placed.current) {
      const [x, y] = project(part, local)
      lineEl.setAttribute('points', `${from} ${x},${y}`)
      dotEl.setAttribute('cx', x)
      dotEl.setAttribute('cy', y)
    }
  }

  const schedule = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(layout, 180)
  }, [layout])

  useEffect(() => {
    hide()
    if (wanted) schedule()
    return () => clearTimeout(timer.current)
  }, [wanted, schedule, hide])

  useFrame(() => {
    if (!wanted) return
    const view = camera.matrixWorldInverse
    const last = lastView.current
    if (view.elements.some((n, i) => Math.abs(n - last.elements[i]) > 1e-4)) {
      last.copy(view)
      hide()
      schedule()
    } else if (placed.current.length) follow()
  })
  return null
}
