import * as THREE from 'three'
import { expect, it, vi } from 'vitest'
import { Figures } from '../src/people/figures'
import { LID_ARC } from '../src/people/eyes'
import { FIBRE_LIGHT, LIPS, scalpFinish } from '../src/people/portrait-finish'
import { partOf, PICS } from '../src/people/shape'
import { compose, HEADS } from '../src/people/wardrobe'

// Assemble the actual material without building the pose library or loading photos.
vi.mock('../src/people/hands', () => ({
  HAND_WIDE: 1, POSES: 1,
  handSet: () => ({ count: 1, rows: 1, photo: new Float32Array(4), nail: new Uint8Array(1), data: new Uint16Array(8), near: [], mid: [], far: [] }),
}))
vi.mock('../src/body/skin', () => ({ pics: { uHand: { value: null } } }))
vi.mock('../src/people/pictures', () => ({ Pics: class { uniforms = {}; bytes = 0; dispose() {} } }))

it('keeps the scalp response with the hairstyle through wardrobe and kin changes', () => {
  const alignment = new Map<string, number>()
  for (const [head, spec] of Object.entries(HEADS)) {
    const body = compose({ head, wear: 'man-shirt' })
    const packed = scalpFinish(body)
    expect(scalpFinish(compose({ head, wear: 'woman-dress', face: 3 })), head).toBe(packed)
    expect(new Uint16Array([packed])[0]).toBe(packed)
    expect(packed === 0, head).toBe(Boolean(spec.hat || body.bareScalp))
    alignment.set(head, packed & 255)
  }
  expect(alignment.size).toBeGreaterThanOrEqual(21)
  expect(alignment.get('woman-trench')!).toBeGreaterThan(alignment.get('woman-elder')!)
})

function shader() {
  const figures = new Figures(1, 1, 1, 1)
  try {
    const material = figures.near.material as THREE.Material
    const shared = figures.mid.material === material && figures.far.material === material
    const s = { ...THREE.ShaderLib.standard, uniforms: {} } as Parameters<typeof material.onBeforeCompile>[0]
    material.onBeforeCompile(s, {} as THREE.WebGLRenderer)
    return { shared, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader }
  } finally { figures.dispose() }
}
const { shared, vertexShader, fragmentShader: frag } = shader()

it('uses the spare position channel at every distance and keeps the existing texture budget', () => {
  expect(shared).toBe(true)
  expect(vertexShader).toContain('vec3(rest.xyz)')
  expect(vertexShader).toContain('vec2(rest.w >> 8u, rest.w & 255u)')
  const uniforms = (source: string) => Array.from(source.matchAll(/uniform\s+(?:highp\s+)?[ui]?sampler\w+\s+([^;]+);/g), m => m[1]).flatMap(names => names.split(/,\s*/))
  const builtIn = uniforms(THREE.ShaderLib.standard.fragmentShader)
  const added = uniforms(frag).filter(n => !builtIn.includes(n))
  expect(added.sort()).toEqual(['uPores', 'uIris', 'uBones', 'uHeadY', 'uHeadC', 'uClothY', 'uClothC', 'uHandPhoto'].sort())
  expect(frag.match(/textureGrad\(uIris,/g)).toHaveLength(1)
  expect(frag).toContain('float fibres = dot(iris,')
  expect(frag).toContain('iris = fibres * dye.rgb')
  expect(frag).toContain('textureGrad(uHandPhoto, vec3(fract(p/.11),2.)')
  expect(frag.match(/textureGrad\(uPores,/g)).toHaveLength(3) // shared fabric, skin and throat fold reads
  expect(frag).toContain('dy * 12.5).gba')
})

it('uses the moving lip seam and eye aperture and leaves other head islands alone', () => {
  expect(frag).toContain(LIPS)
  expect(frag).toContain('pAt.y += (lipY - y)')
  expect(frag.indexOf('pSkin *= 1. - cavity')).toBeGreaterThan(frag.indexOf('pAt.y += (lipY - y)'))
  expect(frag.indexOf(LIPS)).toBeGreaterThan(frag.indexOf('pSkin *= 1. - cavity'))
  expect(LIPS).toContain('pLip = pSkin * rim')
  expect(LIPS).not.toMatch(/diffuseColor|uTime|gl_FragCoord/)
  for (const id of ['earR', 'earL', 'knot']) expect(partOf(id).chart[1] / PICS.head[1]).toBeGreaterThan(.84)
  expect(frag).toContain('if (e.x >= 0.')
  expect(vertexShader).toContain('eyePlane = vec2(abs(p.x), p.y)')
  expect(vertexShader.indexOf('eyePlane = vec2(abs(p.x)')).toBeLessThan(vertexShader.indexOf('p.yz += photo.zw'))
  expect(frag).toContain('vec2 q = vPhoto.zw;')
  expect(frag).toContain(LID_ARC)
  expect(vertexShader).toContain(LID_ARC)
  expect(frag).toContain('side < 0. ? arc.z : arc.w')
  expect(frag).toContain('pCatch = pWet *')
  expect(frag).toContain('normal + pCornea * pWet')
})

it('projects teeth after lip motion and before skinning, masking them at closure', () => {
  const projection = vertexShader.indexOf('eyePlane = vec2(p.x,p.y-')
  expect(projection).toBeGreaterThan(vertexShader.indexOf('p.yz += photo.zw'))
  expect(vertexShader).toContain('1. - smile.w * max(0.,expr.y)')
  expect(vertexShader).toContain('sign(photo.x) * jaw.w')
  expect(vertexShader).toContain('clamp(x/rim.x,0.,1.)')
  expect(vertexShader).toContain('1.-smoothstep(rim.x,rim.z,x)')
  expect(vertexShader).toContain('eyePlane = vec2(p.x,p.y-jaw.x)')
  expect(projection).toBeLessThan(vertexShader.indexOf('mat4 m = boneAt(bones.x) * w.x'))
  expect(frag).toMatch(/if \(speech > 0\. && vAt\.y < \.84[^{}]*\) \{[^{}]*if \(cavity > 0\.\) \{[^{}]*vec2 dental =/)
  expect(frag).toContain('.5+q.x/jaw.y')
  expect(frag).toContain('.72-(q.y+jaw.z)/.014')
  expect(frag).toContain('mix(diffuseColor.rgb, inside, cavity)')
  expect(frag.match(/if \(e\.x (?:>=|<) 0\. && vPhoto\.y < -9\./g)).toHaveLength(2)
  expect(frag).toContain('orbitY = vCard.y - about(')
})

it('keeps the knee bend and hand contact on the skinned cloth', () => {
  expect(vertexShader).toContain('smoothstep(-.046,.106,lap.x-p.y)')
  expect(vertexShader).toContain('shins*bend*dot(w,vec4(1.))')
  expect(vertexShader.match(/palmShade\(at,boneAt\(/g)).toHaveLength(2)
})

it('carries open smiles through the cheek and lower eyelid and lights the moving surface', () => {
  expect(vertexShader).toContain('grin = joy * smoothstep(.04,.86,expr.x)')
  expect(vertexShader).toContain('grin*corner')
  expect(vertexShader).toContain('grin)*cheek')
  expect(LID_ARC).toContain('float lift = joy*')
  expect(vertexShader.indexOf('mat3(m)*(p-neutral)')).toBeGreaterThan(vertexShader.indexOf('grin*corner'))
  expect(vertexShader).toContain('vExpression = mat3(viewMatrix)*mat3(here)*expressionDelta')
  expect(frag).toContain('dot(normal,dFdx(vExpression))')
  expect(frag).toContain('dot(normal,dFdy(vExpression))')
  expect(frag.indexOf('dot(normal,dFdy(vExpression))')).toBeLessThan(frag.indexOf('pBroad = normalize'))
})

it('separates fine relief from scattering and shades loose fibres after rain and skin masking', () => {
  expect(frag).toContain('normal = reliefNormal(')
  expect(frag).toContain('vec2 dermis = vCard + e.zw;')
  expect(frag.indexOf('pBroad = normalize')).toBeGreaterThan(frag.indexOf('normal = reliefNormal('))
  expect(frag.indexOf('dFdx(pPore)')).toBeGreaterThan(frag.indexOf('pBroad = normalize'))
  expect(frag).toContain('dot(pBroad, l.direction)')
  expect(frag).toContain('BRDF_GGX(l.direction, V, N, film)')
  expect(frag).toContain('pGloss = mix(pGloss, 1., wet)')
  expect(frag.indexOf('pNap = (1. - pSkin) * smoothstep')).toBeGreaterThan(frag.indexOf('pGloss = mix(pGloss, 1., wet)'))
  expect(frag).toContain(FIBRE_LIGHT)
  expect(FIBRE_LIGHT).toContain('l.color * nl * sheen * pSheen')
  expect(frag).toContain('pSheen * sheen * pOpen * irradiance')
  expect(THREE.ShaderChunk.lights_physical_pars_fragment).toContain('float IBLSheenBRDF(')
})
