import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import base from '../src/textures/base.json'
import { SURFACES, layer, type SurfaceName } from '../src/textures/surfaces'
import { metroConcrete, metroFixtures, metroPlatform, metroSleeper, metroTunnelConcrete } from '../src/world/materials'
import { metroStation } from '../src/meshes/metro-station'
import { metroBody } from '../src/meshes/metro'
import { railWorks, tunnelWorks } from '../src/world/rail-works'
import { FlatBuilder, Raster } from '../src/world/shapes'
import type { RailLine } from '../src/world/types'

const GENERATED = [
  'station-stone', 'station-concrete', 'tunnel-lining', 'tactile-yellow', 'galvanized-steel',
  'dark-steel', 'train-shell', 'train-seat', 'train-floor', 'concrete-sleeper',
] as const satisfies readonly SurfaceName[]

const FILES = import.meta.glob('../src/textures/base/*.webp')

function shader(material: THREE.Material) {
  const result = { ...THREE.ShaderLib.standard, uniforms: {} } as Parameters<typeof material.onBeforeCompile>[0]
  material.onBeforeCompile(result, {} as THREE.WebGLRenderer)
  return result
}

function layers(mesh: THREE.Mesh) {
  const a = (mesh.geometry as THREE.BufferGeometry).attributes.surf.array as ArrayLike<number>
  const out = new Set<number>()
  for (let i = 0; i < a.length; i += 4) out.add(a[i])
  return out
}

describe('generated transit surface layers', () => {
  it('ships every generated texture as a catalogued repeating base layer', () => {
    expect(new Set(SURFACES).size).toBe(SURFACES.length)
    const meta = base as unknown as Record<string, { as: string; m: number[]; mean: number[] }>
    for (const name of GENERATED) {
      expect(SURFACES).toContain(name)
      const p = meta[name]
      expect(p.as, name).toBe('surface')
      expect(p.m, name).toHaveLength(2)
      for (const m of p.m) { expect(m, name).toBeGreaterThan(0.4); expect(m, name).toBeLessThan(6) }
      expect(p.mean, name).toHaveLength(3)
      expect(Object.hasOwn(FILES, `../src/textures/base/${name}.webp`), name).toBe(true)
    }
  })

  it('selects the generated layers through the structure, tunnel, sleeper and fixture shaders', () => {
    const station = shader(metroPlatform).fragmentShader
    expect(station).toContain('vGrainLayer')
    for (const name of ['station-stone', 'tactile-yellow', 'galvanized-steel', 'dark-steel'] as SurfaceName[]) {
      expect(station, name).toContain(`grainLayer==${layer(name)}?${layer(name)}`)
    }
    expect(station).toContain(`:${layer('station-concrete')};`)
    expect(station).not.toContain('int grain=')
    const tunnel = shader(metroTunnelConcrete).fragmentShader
    expect(tunnel).toContain(`surfBump(faceUV,${layer('tunnel-lining')})`)
    expect(tunnel).not.toContain('station-stone')
    const sleeper = shader(metroSleeper).fragmentShader
    expect(sleeper).toContain(`surfBump(faceUV,${layer('concrete-sleeper')})`)
    expect(sleeper).toContain('float exposed=1.;')
    const fixtures = shader(metroFixtures)
    expect(fixtures.vertexShader).toContain('attribute vec4 surf;')
    expect(fixtures.vertexShader).toContain('vFixWorld = position;')
    expect(fixtures.fragmentShader).toContain('vFixWorld.xz + vFixWorld.y * vec2(.34, .72)')
    expect(fixtures.fragmentShader).toContain(`if (fixLayer < 0) fixLayer = ${layer('metal-painted')};`)
    expect(metroSleeper.customProgramCacheKey()).not.toBe(metroConcrete.customProgramCacheKey())
    expect(metroFixtures.customProgramCacheKey()).not.toBe(metroPlatform.customProgramCacheKey())
  })

  it('uses the shared generated materials and surface layers on station parts', () => {
    const group = metroStation({ x: 0, z: 0, y: 4.8, heading: 0, half: 0, name: 'Test' }, 'fr', 'paris')
    const meshes = group.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh)
    const platform = meshes.find((m) => m.material === metroPlatform)
    const fixtures = meshes.find((m) => m.material === metroFixtures)
    expect(platform).toBeDefined()
    expect(fixtures).toBeDefined()
    expect(platform!.userData.own).toBe(false)
    expect(fixtures!.userData.own).toBe(false)
    const signs=group.userData.stationSigns
    expect(signs).toContainEqual(expect.objectContaining({text:'Test',nz:1}))
    expect(signs).toContainEqual(expect.objectContaining({text:'Test',nz:-1}))
    expect(signs).toContainEqual(expect.objectContaining({text:'Quai 2   ·   Sortie →'}))
    expect(signs).toContainEqual(expect.objectContaining({text:'Quai 2   ·   Sortie ←'}))
    const p = layers(platform!), f = layers(fixtures!)
    for (const name of ['station-concrete', 'station-stone', 'tactile-yellow', 'galvanized-steel', 'dark-steel'] as SurfaceName[]) {
      expect(p.has(layer(name)), name).toBe(true)
    }
    for (const name of ['galvanized-steel', 'dark-steel', 'tactile-yellow'] as SurfaceName[]) expect(f.has(layer(name)), name).toBe(true)
  })

  it('lays generated shell, seat, floor and roof surfaces into train bodies', () => {
    const g = metroBody('middle', 0x428e83)
    const a = g.attributes.surf.array as ArrayLike<number>, found = new Set<number>()
    let enamelShell = false
    for (let i = 0; i < a.length; i += 4) {
      found.add(a[i])
      if (a[i] === layer('train-shell') && a[i + 3] === -2) enamelShell = true
    }
    for (const name of ['train-shell', 'train-seat', 'train-floor', 'galvanized-steel'] as SurfaceName[]) expect(found.has(layer(name)), name).toBe(true)
    expect(enamelShell).toBe(true)
  })

  it('separates cast sleepers from tunnel lining and elevated decks', () => {
    const line: RailLine = { kind: 'metro', level: 'tunnel', service: false, start: 0, points: new Float32Array([0, -8, 0, 0, -8, 40]) }
    const tunnel = tunnelWorks([line], [])
    expect(tunnel.walls.index.length).toBeGreaterThan(0)
    expect(tunnel.sleepers.index.length).toBeGreaterThan(0)
    const source = [{ pts: [5, 20, 115, 20], p: { class: 'transit', subclass: 'subway', brunnel: 'bridge', layer: 2 } }]
    const rail = railWorks(source, (p) => p, 300, new FlatBuilder(), new FlatBuilder(), new FlatBuilder(), { has: () => false }, new Raster(300), () => true)
    expect(rail.viaduct.index.length).toBeGreaterThan(0)
    expect(rail.sleepers.index.length).toBeGreaterThan(0)
  })
})
