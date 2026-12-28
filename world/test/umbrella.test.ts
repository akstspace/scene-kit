import { expect, test } from 'vitest'
import * as T from 'three'
import { assemble, canopy } from '../src/body/umbrella'
import { gripSkin } from '../src/body/grip'
import { skinMaterial } from '../src/body/skin'
import { makeRunoff, poseRig } from '../src/body/runoff'

const storm = { rain: 1, wind: 1.65, gusts: .9, windDirection: 90, seed: 39 }
const dry = { ...storm, rain: 0 }

test('the hem, streams and beads share scene lighting and retain transparent coverage', () => {
  const camera = new T.PerspectiveCamera(), canopyGroup = new T.Group()
  camera.add(canopyGroup); poseRig(canopyGroup, 0, 0, 0, 0, -.085)
  const { water, update, dispose } = makeRunoff(camera, canopyGroup, canopy)
  update(.73, storm, true, true)
  const { material, geometry } = water
  expect(water.receiveShadow).toBe(true)
  expect(material).toBeInstanceOf(T.MeshPhysicalMaterial)
  expect(material).toMatchObject({ transparent:true, depthWrite:false, depthTest:true,
    premultipliedAlpha:true, forceSinglePass:true, transmission:0, ior:1.333 })
  expect(material.emissive.getHex()).toBe(0)
  const { normal, position } = geometry.attributes, count = 2 * water.userData.pairs
  expect(count).toBeGreaterThan(100)
  const left = new T.Vector3(), right = new T.Vector3(), mid = new T.Vector3(), other = new T.Vector3()
  let caps = 0, sides = 0, error = 0
  for (let i=0;i<count;i+=2) {
    left.fromBufferAttribute(normal, i); right.fromBufferAttribute(normal, i+1)
    mid.fromBufferAttribute(position, i).add(other.fromBufferAttribute(position, i+1)).normalize()
    error = Math.max(error, Math.abs(left.length()-1), Math.abs(right.length()-1), Math.abs(mid.dot(left)), Math.abs(mid.dot(right)))
    if (left.dot(right) > .99) caps++
    if (left.dot(right) < -.99) sides++
  }
  expect(error).toBeLessThan(.00005)
  expect(caps).toBeGreaterThan(0); expect(sides).toBeGreaterThan(0)
  dispose()
})

test('water follows the moving rim, persists after rain, and clears on a dry cut', () => {
  const camera = new T.PerspectiveCamera(), rig = new T.Group(), canopyGroup = new T.Group()
  camera.add(rig); rig.add(canopyGroup); canopyGroup.rotation.set(.175, 0, .235)
  poseRig(rig, 0, 0, 0, 0, -.085)
  const { water, update, dispose } = makeRunoff(camera, canopyGroup, canopy)
  const g = water.geometry
  update(-.1, dry, true, true)
  expect(water.visible).toBe(false)
  update(0, storm, true, false)
  expect(g.drawRange.count).toBeGreaterThan(300)
  const at = () => g.attributes.position.array.slice(0, water.userData.pairs * 6)
  const first = at()
  camera.rotation.y = .04; camera.position.x = .055
  update(.04, storm, true, false)
  expect(at().every(Number.isFinite)).toBe(true)
  expect(at()).not.toEqual(first)
  update(.08, dry, true, false)
  expect(water.visible).toBe(true)
  for (let i=3;i<=60;i++) update(i*.04, dry, i===60, false)
  expect(water.visible).toBe(false)
  update(0, storm, true, true); update(.04, dry, true, true)
  expect(g.drawRange.count).toBe(0)
  dispose(); expect(camera.children).toEqual([rig])
})

test('grip and flow replay identically across sparse captures, without changing shared skin or camera settings', () => {
  const camera = new T.PerspectiveCamera(65, 16/9, .16, 200), shared = skinMaterial.onBeforeCompile
  const skin = gripSkin({}), rig = assemble(camera, new T.Texture(), new T.Texture(), skin)
  expect(camera.near).toBe(.085)
  expect(skinMaterial.onBeforeCompile).toBe(shared)
  expect(rig.grip.hand.geometry.attributes.flatN.count).toBeGreaterThan(1000)
  expect((rig.grip.grip.geometry as T.CylinderGeometry).parameters.radiusBottom).toBeCloseTo(.0186, 5)
  function run(sparse:boolean, windDirection=90) {
    for (let i=0;i<24;i++) {
      camera.position.set(i/19,1.58,-i/55); camera.rotation.set(-.08,i*.014,0,'YXZ')
      rig.update(i/24, { ...storm, windDirection }, !sparse || i===23)
    }
    rig.grip.hand.skeleton.update()
    const {position, normal, water} = rig.water.geometry.attributes, size = 6 * rig.water.userData.pairs
    return { points: position.array.slice(0,size), normals: normal.array.slice(0,size),
      profile: water.array.slice(0,size), bones: rig.grip.hand.skeleton.boneMatrices!.slice() }
  }
  const full = run(false)
  expect(full.points.length).toBeGreaterThan(500)
  expect(full.bones.every(Number.isFinite)).toBe(true)
  expect(run(true)).toEqual(full)
  expect(run(true,270).points).not.toEqual(full.points)
  let disposed = 0
  skin.addEventListener('dispose',()=>disposed++)
  rig.dispose()
  expect(disposed).toBe(1); expect(camera.near).toBe(.16); expect(camera.children.length).toBe(0)
}, 15000)
