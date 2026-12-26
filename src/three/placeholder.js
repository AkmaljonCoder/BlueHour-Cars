// Placeholder coupé with the same part names, materials and conventions as the
// real GLB. The outer panels are cut from one continuous surface, so they line
// up when assembled and share smooth reflections.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const END = 2.2 // the body surface runs from -END to END, then rounded caps close it
const AXLE = 1.4
const WHEEL_Y = 0.35
const ARCH = 0.41
const SILL = 0.2

const curve = (points) => {
  const pts = [...points].sort((a, b) => a[0] - b[0])
  const slope = pts.map((p, i) => {
    const a = pts[Math.max(i - 1, 0)]
    const b = pts[Math.min(i + 1, pts.length - 1)]
    return (b[1] - a[1]) / (b[0] - a[0])
  })
  return (x) => {
    let i = 0
    while (i < pts.length - 2 && x > pts[i + 1][0]) i++
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const h = x1 - x0
    const u = THREE.MathUtils.clamp((x - x0) / h, 0, 1)
    const u2 = u * u
    const u3 = u2 * u
    return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * slope[i]
      + (3 * u2 - 2 * u3) * y1 + (u3 - u2) * h * slope[i + 1]
  }
}

// Car outline, as [z, value]. Positive z is the nose.
const roofline = curve([[2.2, 0.63], [2, 0.71], [1.5, 0.83], [1.02, 0.93], [0.6, 1.12], [0.2, 1.25], [-0.2, 1.29], [-0.6, 1.265], [-1.1, 1.15], [-1.6, 1.0], [-2, 0.925], [-2.2, 0.9]])
const shoulder = curve([[2.2, 0.56], [1.9, 0.68], [1.4, 0.8], [0.7, 0.8], [0, 0.8], [-0.8, 0.84], [-1.4, 0.875], [-2, 0.85], [-2.2, 0.81]])
const halfWidth = curve([[2.2, 0.8], [1.95, 0.89], [1.4, 0.95], [0.5, 0.92], [-0.3, 0.92], [-1.4, 0.97], [-1.95, 0.92], [-2.2, 0.84]])

const sillAt = (z) => {
  const d = Math.min(Math.abs(z - AXLE), Math.abs(z + AXLE))
  return d < ARCH ? Math.max(SILL, WHEEL_Y + Math.sqrt(ARCH * ARCH - d * d)) : SILL
}

const sidePoint = (z, y) => {
  const f = (y - SILL) / (shoulder(z) - SILL)
  const inset = f < 0.6 ? 0.13 * (1 - f / 0.6) ** 2 : 0.05 * ((f - 0.6) / 0.4) ** 2
  return new THREE.Vector3(halfWidth(z) * (1 - inset), y, z)
}
const deckPoint = (z, a) => {
  const s = shoulder(z)
  return new THREE.Vector3(
    halfWidth(z) * 0.95 * Math.max(Math.cos(a), 0) ** 0.62,
    s + (roofline(z) - s) * Math.sin(a) ** 0.92,
    z,
  )
}

// s: 0 = sill, 1 = shoulder, 2 = centre line. side: 1 = left, -1 = right.
const surface = (z, s, side) => {
  const e = 0.004
  let p, du, dz
  const z0 = Math.max(z - e, -END)
  const z1 = Math.min(z + e, END)
  if (s <= 1) {
    const y = THREE.MathUtils.lerp(sillAt(z), shoulder(z), s)
    p = sidePoint(z, y)
    du = sidePoint(z, y + e).sub(sidePoint(z, y - e))
    dz = sidePoint(z1, y).sub(sidePoint(z0, y))
  } else {
    const a = (s - 1) * Math.PI / 2
    const a0 = THREE.MathUtils.clamp(a - e, 0, Math.PI / 2 - 0.02)
    p = deckPoint(z, a)
    du = deckPoint(z, a0 + 2 * e).sub(deckPoint(z, a0))
    dz = deckPoint(z1, a).sub(deckPoint(z0, a))
  }
  const n = du.cross(dz).normalize()
  if (n.x * p.x + n.y * (p.y - 0.5) < 0) n.negate()
  if (s > 1.985) n.setX(0).normalize()
  p.x *= side
  n.x *= side
  return { p, n }
}

// A solid panel from a grid of surface samples.
const panel = (rows, cols, sample, thickness = 0.018) => {
  const pos = []
  const nor = []
  const idx = []
  const w = cols + 1
  const count = (rows + 1) * w
  for (const inner of [false, true]) {
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const { p, n } = sample(r / rows, c / cols)
        if (inner) p.addScaledVector(n, -thickness)
        pos.push(p.x, p.y, p.z)
        nor.push(...(inner ? [-n.x, -n.y, -n.z] : [n.x, n.y, n.z]))
      }
    }
  }
  const A = new THREE.Vector3()
  const B = new THREE.Vector3()
  const C = new THREE.Vector3()
  const N = new THREE.Vector3()
  const tri = (a, b, c) => {
    A.fromArray(pos, a * 3)
    B.fromArray(pos, b * 3).sub(A)
    C.fromArray(pos, c * 3).sub(A)
    N.fromArray(nor, a * 3)
    if (B.cross(C).dot(N) < 0) idx.push(a, c, b)
    else idx.push(a, b, c)
  }
  for (const o of [0, count]) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = o + r * w + c
        tri(a, a + 1, a + w)
        tri(a + 1, a + w + 1, a + w)
      }
    }
  }
  // Cut edges get their own flat normals, facing away from the panel.
  const rim = [] // [edge start, edge end, a neighbour further inside]
  for (let c = 0; c < cols; c++) rim.push([c, c + 1, c + w], [rows * w + c, rows * w + c + 1, (rows - 1) * w + c])
  for (let r = 0; r < rows; r++) rim.push([r * w, (r + 1) * w, r * w + 1], [r * w + cols, (r + 1) * w + cols, r * w + cols - 1])
  const D = new THREE.Vector3()
  for (const [a, b, inside] of rim) {
    A.fromArray(pos, a * 3)
    B.fromArray(pos, b * 3).sub(A)
    C.fromArray(pos, (a + count) * 3).sub(A)
    N.crossVectors(B, C)
    if (N.lengthSq() < 1e-16) continue
    N.normalize()
    const flip = N.dot(D.fromArray(pos, inside * 3).sub(A)) > 0
    if (flip) N.negate()
    const first = pos.length / 3
    for (const i of [a, b, a + count, b + count]) {
      pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
      nor.push(N.x, N.y, N.z)
    }
    if (flip) idx.push(first, first + 2, first + 1, first + 1, first + 2, first + 3)
    else idx.push(first, first + 1, first + 2, first + 1, first + 3, first + 2)
  }

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  return g
}

const GAP = 0.002
const strip = (zFront, zBack, s0, s1, side, thickness) => {
  const from = zFront - GAP
  const to = zBack + GAP
  const rows = Math.max(8, Math.ceil((from - to) * 45))
  const zs = Array.from({ length: rows + 1 }, (_, i) => THREE.MathUtils.lerp(from, to, i / rows))
  // Extra rows where the wheel arch starts, so its edge is cut cleanly.
  for (const axle of [AXLE, -AXLE]) {
    for (const d of [0.0005, -0.0005, -0.002, -0.006, -0.012]) {
      for (const z of [axle + ARCH + d, axle - ARCH - d]) if (z < from && z > to) zs.push(z)
    }
  }
  zs.sort((a, b) => b - a)
  const last = zs.length - 1
  return panel(last, 14, (r, c) =>
    surface(zs[Math.round(r * last)], THREE.MathUtils.lerp(s0, s1, c), side), thickness)
}
const across = (zFront, zBack, s, thickness) =>
  panel(Math.max(8, Math.ceil((zFront - zBack) * 30)), 40, (r, c) => {
    const q = c * 2 - 1
    return surface(THREE.MathUtils.lerp(zFront - GAP, zBack + GAP, r), 2 - Math.abs(q) * (2 - s), q < 0 ? -1 : 1)
  }, thickness)

// Rounded nose and tail. r runs from the edge (1) to the centre (0).
const CAP = { front: { dir: 1, y: 0.5, depth: 0.17 }, rear: { dir: -1, y: 0.7, depth: 0.1 } }
const capPoint = ({ dir, y, depth }, r, s, side) => {
  const { p } = surface(dir * END, Math.max(s, 0), side)
  if (s < 0) p.x *= 1 + s // -1 to 0 follows the lower edge, closing the outline underneath
  return new THREE.Vector3(p.x * r, y + (p.y - y) * r, dir * (END + depth * Math.sqrt(1 - r * r)))
}
const cap = (end) => {
  const e = 0.01
  return panel(20, 84, (rr, c) => {
    const r = Math.cos(rr * Math.PI / 2 * 0.99)
    const q = c * 2 - 1
    const side = q < 0 ? -1 : 1
    const s = 2 - Math.abs(q) * 3
    const p = capPoint(end, r, s, side)
    const r0 = THREE.MathUtils.clamp(r, e, 1 - e)
    const s0 = THREE.MathUtils.clamp(s, -1 + e, 2 - e)
    const n = capPoint(end, r0 + e, s0, side).sub(capPoint(end, r0 - e, s0, side))
      .cross(capPoint(end, r0, s0 + e, side).sub(capPoint(end, r0, s0 - e, side))).normalize()
    if (n.x * p.x + n.y * (p.y - end.y) + n.z * end.dir * 0.2 < 0) n.negate()
    return { p, n }
  })
}
const lightLine = (end, s, rInner, wrap) => [1, -1].map((side) => {
  const pts = []
  for (let i = 6; i >= 1; i--) {
    const z = end.dir * (END - (wrap * i) / 6)
    const y = THREE.MathUtils.lerp(SILL, shoulder(end.dir * END), s)
    const f = (y - sillAt(z)) / (shoulder(z) - sillAt(z))
    pts.push(surface(z, THREE.MathUtils.clamp(f, 0, 1), side).p)
  }
  for (let i = 0; i <= 14; i++) pts.push(capPoint(end, THREE.MathUtils.lerp(1, rInner, i / 14), s, side))
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.013, 8)
})

const box = (w, h, d, x, y, z, radius = 0.02) =>
  new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2.01, h / 2.01, d / 2.01)).translate(x, y, z)
const rod = (from, to, radius) => {
  const a = new THREE.Vector3(...from)
  const b = new THREE.Vector3(...to)
  const dir = b.clone().sub(a)
  return new THREE.CylinderGeometry(radius, radius, dir.length(), 14)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()))
    .translate(...a.add(b).multiplyScalar(0.5).toArray())
}

export function buildPlaceholder() {
  const std = (name, color, roughness, metalness, extra) =>
    new THREE.MeshStandardMaterial({ name, color, roughness, metalness, ...extra })
  const m = {
    paint: new THREE.MeshPhysicalMaterial({
      name: 'paint', color: '#0a1c4d', metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      name: 'glass', color: '#101b2c', metalness: 0.35, roughness: 0.06, transparent: true, opacity: 0.6,
    }),
    trim: std('trim', '#0b0d12', 0.55, 0.2),
    liner: std('liner', '#050609', 0.95, 0, { side: THREE.DoubleSide }),
    metal: std('metal', '#8a93a3', 0.32, 0.95),
    rubber: std('rubber', '#0a0b0d', 0.85, 0),
    leather: std('leather', '#4a3a30', 0.65, 0),
    battery: std('battery', '#26324a', 0.45, 0.6),
    head: std('headlight', '#201a14', 0.3, 0, { emissive: '#ffd9ae', emissiveIntensity: 1 }),
    tail: std('taillight', '#200608', 0.3, 0, { emissive: '#ff2b1c', emissiveIntensity: 1 }),
  }

  const car = new THREE.Group()
  car.name = 'placeholder'
  // Geometry is written in car space, then moved so the part turns around its pivot.
  const add = (name, pivot, pieces) => {
    const g = new THREE.Group()
    g.name = name
    g.position.set(...pivot)
    for (const [material, ...geometries] of pieces) {
      // One mesh per material keeps the number of draw calls low.
      const merged = mergeGeometries(geometries.flat().map((geometry) => {
        geometry.deleteAttribute('uv')
        return geometry.index ? geometry.toNonIndexed() : geometry
      }))
      g.add(new THREE.Mesh(merged.translate(-pivot[0], -pivot[1], -pivot[2]), m[material]))
    }
    car.add(g)
  }
  const both = (fn) => [fn(1), fn(-1)]
  // Dark liners so the wheel arches are not see-through.
  const liner = (s, z) => [
    new THREE.CylinderGeometry(ARCH - 0.004, ARCH - 0.004, 0.4, 40, 1, true, 0, Math.PI)
      .rotateZ(Math.PI / 2).translate(s * 0.66, WHEEL_Y, z),
    new THREE.CircleGeometry(ARCH - 0.004, 40, 0, Math.PI).rotateY(Math.PI / 2).translate(s * 0.46, WHEEL_Y, z),
  ]

  const RAIL = 1.42 // lower edge of the roof rail
  const TOP = 1.5 // edge of the roof and screens
  add('body_shell', [0, 0.7, 0], [
    ['paint',
      both((s) => strip(1.95, 0.72, 0, 1, s)), // front wings
      both((s) => strip(1.95, 1.0, 1, 1.2, s)),
      both((s) => strip(1.0, 0.72, 1, RAIL, s)),
      both((s) => strip(1.0, -1.6, RAIL, TOP, s)), // roof rails
      both((s) => strip(-0.6, -1.95, 0, 1, s)), // rear wings
      both((s) => strip(-0.6, -1.6, 1, 1.06, s)),
      both((s) => strip(-1.25, -1.6, 1.06, RAIL, s)),
      both((s) => strip(-1.6, -1.95, 1, 1.2, s))],
    ['glass', both((s) => strip(-0.6, -1.25, 1.06, RAIL, s, 0.008))],
    ['liner', both((s) => [liner(s, AXLE), liner(s, -AXLE)].flat()).flat()],
  ])
  add('bonnet', [0, 0.9, 1.0], [['paint', across(1.95, 1.0, 1.2)]])
  add('boot_lid', [0, 0.98, -1.6], [['paint', across(-1.6, -1.95, 1.2)]])
  add('bumper_front', [0, 0.45, 2.1], [
    ['paint', across(END, 1.95, 0), cap(CAP.front)],
    ['trim', box(1.05, 0.07, 0.08, 0, 0.29, 2.32), box(1.5, 0.03, 0.3, 0, 0.19, 2.14)],
  ])
  add('bumper_rear', [0, 0.45, -2.1], [
    ['paint', across(-1.95, -END, 0), cap(CAP.rear)],
    ['trim', box(1.2, 0.11, 0.08, 0, 0.31, -2.25), box(1.5, 0.03, 0.25, 0, 0.19, -2.12)],
  ])
  for (const [name, s] of [['door_L', 1], ['door_R', -1]]) {
    add(name, [s * 0.9, 0.6, 0.72], [
      ['paint', strip(0.72, -0.6, 0, 1.06, s)],
      ['glass', strip(0.72, -0.6, 1.06, RAIL, s, 0.008)],
      ['trim', box(0.012, 0.018, 0.2, s * 0.918, 0.68, -0.4)],
    ])
  }
  // Glass sits in its opening with a small margin, so it can lift out cleanly.
  add('glass_front', [0, 1.05, 0.62], [['glass', across(0.985, 0.24, TOP + 0.045, 0.008)]])
  add('glass_roof', [0, 1.27, -0.2], [['glass', across(0.24, -0.62, TOP + 0.045, 0.008)]])
  add('glass_rear', [0, 1.12, -1.1], [['glass', across(-0.62, -1.585, TOP + 0.045, 0.008)]])
  add('headlights', [0, 0.52, 2.2], [['head', lightLine(CAP.front, 0.88, 0.5, 0.2)]])
  add('taillights', [0, 0.74, -2.2], [['tail', lightLine(CAP.rear, 0.86, 0, 0.24)]])
  for (const [name, s] of [['mirror_L', 1], ['mirror_R', -1]]) {
    add(name, [s * 0.9, 0.86, 0.62], [
      ['paint', box(0.17, 0.1, 0.1, s * 1.03, 0.92, 0.6, 0.045)],
      ['trim', rod([s * 0.86, 0.84, 0.62], [s * 0.98, 0.9, 0.61], 0.014)],
    ])
  }

  const seat = (x, z, w, back) => {
    const rest = box(w, back, 0.13, 0, back / 2, 0, 0.05).rotateX(-0.28).translate(x, 0.52, z - 0.2)
    return [box(w, 0.14, 0.48, x, 0.5, z + 0.05, 0.05), rest]
  }
  add('seats_front', [0, 0.5, -0.05], [['leather', seat(0.38, 0, 0.46, 0.56), seat(-0.38, 0, 0.46, 0.56)]])
  add('seats_rear', [0, 0.5, -0.75], [['leather', seat(0.27, -0.7, 0.34, 0.42), seat(-0.27, -0.7, 0.34, 0.42)]])
  add('dashboard', [0, 0.76, 0.7], [
    ['trim', box(1.5, 0.15, 0.3, 0, 0.76, 0.72, 0.05), box(0.24, 0.12, 0.7, 0, 0.5, 0.3, 0.04)],
    ['metal', box(1.36, 0.012, 0.01, 0, 0.75, 0.567, 0.004)],
  ])
  add('steering_wheel', [0.38, 0.77, 0.46], [['trim',
    new THREE.TorusGeometry(0.165, 0.016, 12, 48).rotateX(-0.35).translate(0.38, 0.77, 0.46),
    box(0.3, 0.035, 0.02, 0.38, 0.77, 0.46, 0.01),
    rod([0.38, 0.77, 0.46], [0.38, 0.72, 0.62], 0.024)]])

  add('floor_chassis', [0, 0.2, 0], [
    ['trim', box(1.5, 0.04, 1.96, 0, 0.19, 0), box(0.84, 0.04, 1.1, 0, 0.19, 1.45), box(0.84, 0.04, 1.1, 0, 0.19, -1.45)],
    ['metal', both((s) => box(0.07, 0.1, 1.96, s * 0.72, 0.25, 0)),
      both((s) => box(0.06, 0.07, 1.1, s * 0.37, 0.24, 1.45)), both((s) => box(0.06, 0.07, 1.1, s * 0.37, 0.24, -1.45))],
  ])
  const modules = []
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) modules.push(box(0.62, 0.05, 0.26, s * 0.34, 0.375, -0.78 + i * 0.312, 0.012))
  add('battery_pack', [0, 0.3, 0], [['battery', box(1.4, 0.13, 1.9, 0, 0.29, 0, 0.03)], ['metal', modules]])
  for (const [name, z] of [['motor_front', AXLE], ['motor_rear', -AXLE]]) {
    add(name, [0, 0.38, z], [
      ['metal', new THREE.CylinderGeometry(0.13, 0.13, 0.34, 36).rotateZ(Math.PI / 2).translate(0, 0.38, z), box(0.12, 0.24, 0.32, 0.2, 0.39, z, 0.05)],
      ['battery', box(0.3, 0.07, 0.24, 0, 0.53, z)],
    ])
  }
  for (const [name, z] of [['suspension_front', AXLE], ['suspension_rear', -AXLE]]) {
    add(name, [0, 0.38, z], [
      ['metal',
        both((s) => rod([s * 0.42, 0.28, z + 0.18], [s * 0.68, 0.27, z], 0.016)),
        both((s) => rod([s * 0.42, 0.28, z - 0.18], [s * 0.68, 0.27, z], 0.016)),
        both((s) => rod([s * 0.42, 0.46, z + 0.12], [s * 0.67, 0.45, z], 0.013)),
        both((s) => rod([s * 0.42, 0.46, z - 0.12], [s * 0.67, 0.45, z], 0.013)),
        both((s) => rod([s * 0.28, 0.36, z], [s * 0.68, 0.36, z], 0.02))],
      ['trim', both((s) => rod([s * 0.6, 0.3, z + 0.05], [s * 0.5, 0.68, z + 0.03], 0.035))],
    ])
  }

  const tyre = [[0.235, -0.11], [0.31, -0.115], [0.338, -0.095], [0.348, -0.06], [0.35, 0], [0.348, 0.06], [0.338, 0.095], [0.31, 0.115], [0.235, 0.11]]
    .map(([r, y]) => new THREE.Vector2(r, y))
  const wheel = (s, z) => {
    const x = s * 0.8
    const place = (g) => g.rotateZ(-s * Math.PI / 2).translate(x, WHEEL_Y, z)
    const spokes = Array.from({ length: 10 }, (_, i) =>
      place(box(0.026, 0.022, 0.2, 0, 0.085, 0.135, 0.008).rotateY(i * Math.PI / 5)))
    return [
      ['rubber', place(new THREE.LatheGeometry(tyre, 64))],
      ['metal', spokes, place(new THREE.TorusGeometry(0.236, 0.013, 10, 64).rotateX(Math.PI / 2).translate(0, 0.095, 0)),
        place(new THREE.CylinderGeometry(0.045, 0.05, 0.04, 28).translate(0, 0.085, 0)),
        place(new THREE.CylinderGeometry(0.17, 0.17, 0.016, 48).translate(0, 0.02, 0))],
      ['trim', place(new THREE.CylinderGeometry(0.236, 0.236, 0.19, 48, 1, true).translate(0, -0.005, 0)),
        place(new THREE.CylinderGeometry(0.235, 0.235, 0.01, 48).translate(0, -0.06, 0))],
    ]
  }
  for (const [name, s, z] of [['wheel_FL', 1, AXLE], ['wheel_FR', -1, AXLE], ['wheel_RL', 1, -AXLE], ['wheel_RR', -1, -AXLE]]) {
    add(name, [s * 0.8, WHEEL_Y, z], wheel(s, z))
  }
  return car
}
