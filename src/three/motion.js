// The exploded-view motion as pure maths: seconds in, part position out.
// The GSAP timeline, the GPU light trails and scripts/check-explosion.mjs all use these values.
export const DURATION = 4 // seconds, opening
export const CLOSE_SPEED = 4 / 3 // reassembly plays the same timeline back in 3 seconds
export const START = 0.7 // parts wait for the band of light
export const MOVE = 1.1 // travel time of each part
export const LAG = 0.2 // the other axes follow the leading one, so parts lift clear before they spread
const AXES = ['x', 'y', 'z']

const ease = (u) => {
  const t = Math.min(Math.max(u, 0), 1)
  return t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3
}

export const axisStart = (part, axis) =>
  START + part.delay + (part.lead && AXES.indexOf(part.lead) !== axis ? LAG : 0)

// Writes [x, y, z, rx, ry, rz] into out.
export function partPose(part, time, out) {
  for (let i = 0; i < 3; i++) out[i] = part.offset[i] * ease((time - axisStart(part, i)) / MOVE)
  const turn = ease((time - START - part.delay - LAG) / MOVE)
  for (let i = 0; i < 3; i++) out[i + 3] = part.rotation[i] * turn
  return out
}
