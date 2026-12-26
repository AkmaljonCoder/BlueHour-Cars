import * as THREE from 'three'

// Adds three effects to every material: the travelling band of light, a warm rim on the
// selected part, and dimming for the others.
export const sweep = {
  uSweepZ: { value: 10 },
  uSweepPower: { value: 0 },
  uCarInverse: { value: new THREE.Matrix4() },
}

const inject = (source, anchor, code) => {
  if (!source.includes(anchor)) console.warn(`Shader anchor not found: ${anchor}`)
  return source.replace(anchor, code)
}

export function patchMaterial(material, own) {
  if (!material.isMeshStandardMaterial) return
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sweep, own)
    shader.vertexShader = inject(
      `uniform mat4 uCarInverse;\nvarying float vCarZ;\n${shader.vertexShader}`,
      '#include <project_vertex>',
      '#include <project_vertex>\nvCarZ = (uCarInverse * modelMatrix * vec4(transformed, 1.0)).z;',
    )
    shader.fragmentShader = inject(
      `uniform float uSweepZ, uSweepPower, uGlow, uDim;\nvarying float vCarZ;\n${shader.fragmentShader}`,
      '#include <opaque_fragment>',
      `float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);
      float band = exp(-pow((vCarZ - uSweepZ) / 0.055, 2.0));
      outgoingLight = outgoingLight * uDim
        + band * uSweepPower * vec3(0.62, 0.8, 1.0) * (0.1 + 0.9 * rim)
        + uGlow * vec3(1.0, 0.62, 0.3) * (0.015 + 0.5 * rim);
      #include <opaque_fragment>`,
    )
  }
  material.customProgramCacheKey = () => 'bluehour-part'
  material.needsUpdate = true
}
