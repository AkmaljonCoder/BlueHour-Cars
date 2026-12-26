import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing'
import { N8AOPostPass } from 'n8ao'

export default function Effects({ ao, bloom }) {
  const { gl, scene, camera, size } = useThree()
  const dpr = useThree((s) => s.viewport.dpr)

  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 4 })
    c.addPass(new RenderPass(scene, camera))
    if (ao) {
      const pass = new N8AOPostPass(scene, camera, size.width, size.height)
      Object.assign(pass.configuration, {
        aoRadius: 0.35, distanceFalloff: 0.5, intensity: 2.2, halfRes: true, gammaCorrection: false,
      })
      pass.setQualityMode('Low')
      c.addPass(pass)
    }
    const effects = [new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })]
    if (bloom) {
      effects.unshift(new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.1, luminanceSmoothing: 0.3, intensity: 0.55, radius: 0.6 }))
    }
    const last = new EffectPass(camera, ...effects)
    last.dithering = true // keeps the dark sky free of visible steps
    c.addPass(last)
    return c
  }, [gl, scene, camera, ao, bloom])

  useEffect(() => () => composer.dispose(), [composer])
  useEffect(() => composer.setSize(size.width, size.height), [composer, size, dpr])
  useFrame((_, delta) => composer.render(delta), 1)
  return null
}
