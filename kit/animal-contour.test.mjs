import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import library from './library/index.json' with { type:'json' }
import { refineSkin, refineHerd } from './animal-contour.mjs'
import { prepareSurfaces } from './surface.mjs'
import { groom } from './pelage/groom.mjs'
import { cheekRuff, roundFeatures, shapePads } from './pelage/features.mjs'
import { forelock } from './pelage/forelock.mjs'
import { preserveWinding } from './animal-winding.mjs'

function patch(name, color, x, y = 1) {
  const g = new T.PlaneGeometry(2,2,2,2).translate(x,y,0).deleteAttribute('uv')
  const n = g.attributes.position.count
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(n*4,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(n*4,4))
  for (let i=0; i<n; i++) g.attributes.skinWeight.setX(i,1)
  return new T.SkinnedMesh(g,new T.MeshStandardMaterial({name,color}))
}

test('coat edges meet through subdivision, keeping soles, interiors, alpha and surface hooks', () => {
  const a = patch('Main',0x222222,-1), b = patch('Main_Light',0xeeeeee,1)
  a.material.vertexColors = true
  a.geometry.setAttribute('color',new T.Float32BufferAttribute(Array(9).fill([1,1,1,.75]).flat(),4))
  const scene = new T.Group().add(a,b), asset = {kind:'animal',id:'cow'}
  prepareSurfaces(scene,asset,1,{})
  const dark = a.material, light = b.material
  refineHerd(T,scene,asset)
  assert.equal(a.material.onBeforeCompile,dark.onBeforeCompile)
  assert.equal(a.material.customProgramCacheKey(),dark.customProgramCacheKey())
  const seam = mesh => {
    assert.ok(mesh.material.vertexColors && mesh.material.color.getHex() === 0xffffff)
    const {position,color} = mesh.geometry.attributes, samples = new Map()
    for (let i=0; i<position.count; i++) {
      const x = position.getX(i), y = position.getY(i), r = color.getX(i)
      if (mesh === a) assert.equal(color.getW(i),.75)
      if (x === 0 && y > 0) {
        assert.ok(dark.color.r < r && r < light.color.r)
        samples.set(y,r)
      }
      if (y === 0 || Math.abs(x) === 2) assert.equal(r,Math.fround((mesh === a ? dark : light).color.r))
    }
    assert.equal(samples.size,4)
    return samples
  }
  assert.deepEqual(seam(a),seam(b))
})

test('point contacts and bare parts get contour refinement only', () => {
  const scene = new T.Group().add(patch('Main',0x444444,-1),patch('Main_Light',0xcccccc,1,3))
  for (const name of ['Eye_Black','Muzzle','Horns','Hooves']) scene.add(patch(name,0x111111,1))
  refineHerd(T,scene,{kind:'animal',id:'cow'})
  for (const mesh of scene.children) {
    assert.equal(mesh.geometry.index.count,24*4)
    assert.equal(mesh.geometry.attributes.color,undefined)
    assert.equal(mesh.material.vertexColors,false)
  }
})

test('stag sock gradients reach the fetlock independently of the antler height', () => {
  const shin = patch('Material',0x946037,-1), sock = patch('Material.003',0xc7b69a,1)
  for (const mesh of [shin,sock]) mesh.geometry.scale(1,.21,1).translate(0,.15,0)
  const antler = patch('Horns',0x553826,0,6)
  const scene = new T.Group().add(shin,sock,antler)
  const hoof = sock.material.color.r
  refineHerd(T,scene,{kind:'animal',id:'stag'})
  const c = sock.geometry.attributes.color
  assert.equal(c.getX(6),Math.fround(hoof))
  assert.ok(c.getX(3)<hoof && c.getX(3)>.1)
  assert.equal(c.getX(3),shin.geometry.attributes.color.getX(5))
})

test('grooming follows the skin, preserves the original mesh and does not grow hair on eyes or paws', async () => {
  const asset = library.find(a=>a.id==='dog-husky')
  const bytes = readFileSync(new URL('../models/'+asset.file, import.meta.url))
  const {scene,animations} = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
  scene.updateMatrixWorld(true)
  const scale = asset.tall/new T.Box3().setFromObject(scene).getSize(new T.Vector3()).y
  prepareSurfaces(scene,asset,scale,{guard:{value:new T.Texture()},guardShader:''})
  refineHerd(T,scene,asset)
  const meshes = new Map()
  scene.traverse(m=>{ if (m.isSkinnedMesh) meshes.set(m,[m.geometry.attributes.position,m.geometry.index]) })
  groom(T,scene,asset,scale)
  const mixer = new T.AnimationMixer(scene)
  mixer.clipAction(animations.find(a=>a.name==='Walk')).play()
  mixer.update(.19); scene.updateMatrixWorld(true)
  let locks = 0
  for (const [m,[original,idx]] of meshes) {
    const {position,skinWeight,skinIndex,guardLock} = m.geometry.attributes
    if (/\.00[236]$/.test(m.material.name)) { assert.equal(position,original); continue }
    assert.equal(guardLock.count,position.count)
    assert.deepEqual(position.array.subarray(0,original.array.length),original.array)
    assert.deepEqual([...m.geometry.index.array.subarray(0,idx.count)],[...idx.array])
    assert.equal(m.material.defines.KIT_GROOMED,1)
    for (let j=original.count;j<position.count;j+=3) {
      locks++
      assert.equal(guardLock.getX(j),1)
      assert.ok(position.getY(j)>.1)
      assert.ok(Math.abs(new T.Vector4().fromBufferAttribute(skinWeight,j).manhattanLength()-1)<1e-5)
      for (let k=0;k<4;k++) {
        assert.equal(skinWeight.getComponent(j,k),skinWeight.getComponent(j+2,k))
        assert.equal(skinIndex.getComponent(j,k),skinIndex.getComponent(j+2,k))
      }
      if (j%17===0) {
        const base = m.getVertexPosition(j,new T.Vector3()), tip = m.getVertexPosition(j+2,new T.Vector3())
        assert.ok(base.distanceTo(tip)*scale<.05)
      }
    }
  }
  assert.ok(locks>15000 && locks<17500)
})

test('feathers the canine ruff symmetrically without reaching the eyes or muzzle', () => {
  for (const [id,x,y,z] of [['wolf',.462,1.96,1.68],['fox',.394,1.923,1.738]]) {
    const weight = cheekRuff(id,x,y,z)
    assert.ok(weight>.75)
    assert.equal(cheekRuff(id,-x,y,z),weight)
    assert.equal(cheekRuff(id,.223,2.235,2.087),0)
    assert.equal(cheekRuff(id,.05,2.075,2.561),0)
  }
  assert.equal(cheekRuff('horse',.4,1.95,1.74),0)
})

test('the leather pad rounds both copies of a seam and leaves the rest of the skin alone', () => {
  const scene = new T.Group(), a = patch('Black',0x101010,0), b = patch('Main',0x818181,0)
  const nares = [.034,1.952,2.703,.019]
  for (const mesh of [a,b]) {
    mesh.bind(new T.Skeleton([new T.Bone()]),new T.Matrix4())
    mesh.geometry.attributes.position.setXYZ(0,.034,1.952,2.681)
    scene.add(mesh)
  }
  const before = a.geometry.attributes.position.clone()
  shapePads(T,scene,'fox',nares)
  const { position,normal } = a.geometry.attributes
  assert.ok(position.getZ(0)>before.getZ(0))
  assert.deepEqual(position.array,b.geometry.attributes.position.array)
  assert.deepEqual(position.array.slice(3),before.array.slice(3))
  assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal,0).length()-1)<1e-6)
})

for (const asset of library.filter(a => a.kind === 'animal' && a.file && a.moves)) {
  const { id,file } = asset
  test(`${id} fits the muzzle without reversing faces and closes the paired eyes on the film clock`, async () => {
    const data = readFileSync(new URL('../models/'+file,import.meta.url))
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer,'')
    const originals = new Map(), eyes = []
    scene.traverse(m => { if (m.isSkinnedMesh) originals.set(m,m.geometry.attributes.position.clone()) })
    roundFeatures(T,scene,id)
    const [a,b,c,n] = Array.from({length:4},()=>new T.Vector3())
    for (const [m,source] of originals) {
      const {attributes:{position:p},index} = m.geometry
      for (let i=0;i<source.count;i++) if (source.getY(i)<=.018) {
        assert.ok(a.fromBufferAttribute(source,i).equals(b.fromBufferAttribute(p,i)))
      }
      for (let i=0;i<index.count;i+=3) {
        const cross = attr => {
          a.fromBufferAttribute(attr,index.getX(i))
          b.fromBufferAttribute(attr,index.getX(i+1))
          c.fromBufferAttribute(attr,index.getX(i+2))
          return b.sub(a).cross(c.sub(a))
        }
        n.copy(cross(source))
        if (n.lengthSq()>1e-18) assert.ok(n.dot(cross(p))>0,`${m.name} triangle ${i/3}`)
      }
    }
    const blink = refineHerd(T,scene,asset)
    preserveWinding(T,scene)
    for (const [m] of originals) {
      const shader = {...T.ShaderLib.standard,uniforms:{}}
      m.material.onBeforeCompile(shader)
      if (shader.uniforms.uClosure) eyes.push(shader.uniforms.uClosure)
    }
    assert.ok(eyes.length && eyes.every(v=>v===eyes[0]))
    const value = t => { blink(t,0); return eyes[0].value }
    const samples = Array.from({length:72},(_,i)=>value(i/24))
    assert.equal(samples[0],0); assert.ok(samples.includes(1)); assert.equal(samples.at(-1),0)
    for (let i=71;i>=0;i--) assert.equal(value(i/24),samples[i])
    if (id.startsWith('horse') || id==='donkey') {
      const hair = [...originals.keys()].find(m=>m.material.name==='Hair').geometry
      const base = hair.attributes.position.count
      forelock(T,scene,asset)
      assert.ok(hair.attributes.position.count>base)
      for (const attr of Object.values(hair.attributes)) assert.equal(attr.count,hair.attributes.position.count)
      for (let i=base;i<hair.attributes.position.count;i++) {
        assert.ok(Math.abs(new T.Vector4().fromBufferAttribute(hair.attributes.skinWeight,i).manhattanLength()-1)<1e-5)
        assert.ok(Number.isFinite(a.fromBufferAttribute(hair.attributes.position,i).length()))
      }
    }
  })
  test(`${id} retains joint weights, colour layout and contact when refined`, async () => {
    const data = readFileSync(new URL('../models/'+file,import.meta.url))
    const { scene,animations } = await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer,'')
    const mixer = new T.AnimationMixer(scene)
    mixer.clipAction(animations.find(a=>a.name==='Walk')).play()
    const models = []
    scene.traverse(m => { if (m.isSkinnedMesh) models.push(m) })
    assert.ok(models.length > 0)
    for (const m of models) {
      const g = m.geometry, size = g.index.count, attrs = g.attributes
      g.computeBoundingBox(); const base = g.boundingBox.min.y
      const channels = attrs.color?.itemSize
      refineSkin(T,g)
      assert.equal(size*4,g.index.count)
      assert.equal(attrs.color?.itemSize,channels)
      assert.equal(base,g.boundingBox.min.y)
      for (const v of Object.values(attrs)) {
        assert.equal(v.count,attrs.position.count)
        assert.ok(v.array.every(Number.isFinite))
      }
      for (let i=0;i<attrs.position.count;i++) {
        const sum = new T.Vector4().fromBufferAttribute(attrs.skinWeight,i).manhattanLength()
        assert.ok(Math.abs(1-sum)<.0001)
      }
      assert.ok(attrs.skinIndex.array.every(j=>j<m.skeleton.bones.length))
    }
    mixer.update(.19); scene.updateMatrixWorld(true)
    for (const m of models) {
      m.skeleton.update()
      const p = new T.Vector3()
      for (let i=0;i<m.geometry.attributes.position.count;i+=17) assert.ok(Number.isFinite(m.getVertexPosition(i,p).length()))
    }
  })
}
