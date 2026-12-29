import { expect, it } from 'vitest'
import * as THREE from 'three'
import { metroConcrete, metroPlatform, metroSleeper, metroTunnelConcrete, metroTunnelSleeper } from '../src/world/materials'

function shader(material: THREE.Material) {
  const result = { ...THREE.ShaderLib.standard, uniforms: {} } as Parameters<typeof material.onBeforeCompile>[0]
  material.onBeforeCompile(result, {} as THREE.WebGLRenderer)
  return result.fragmentShader
}

it('keeps outdoor rain off tunnel lining while the roof and exposed viaduct can get wet', () => {
  const outdoor = shader(metroConcrete), station = shader(metroPlatform), tunnel = shader(metroTunnelConcrete)
  expect(outdoor).toContain('float exposed=1.;')
  expect(station).toContain('smoothstep(4.62,4.92,vPlatform.y)')
  expect(tunnel).toContain('float exposed=.12;')
  expect(outdoor).toContain('.012*exposed*uRain')
  expect(tunnel).not.toContain('.012*exposed*uRain')
  expect(shader(metroTunnelSleeper)).toContain('float exposed=.12;')
  expect(shader(metroTunnelSleeper)).not.toContain('.012*exposed*uRain')
  expect(shader(metroSleeper)).toContain('.012*exposed*uRain')
  expect(metroTunnelSleeper.customProgramCacheKey()).not.toBe(metroSleeper.customProgramCacheKey())
  expect(metroTunnelConcrete.customProgramCacheKey()).not.toBe(metroConcrete.customProgramCacheKey())
})
