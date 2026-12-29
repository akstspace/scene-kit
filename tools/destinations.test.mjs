import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Box3, Float32BufferAttribute, PerspectiveCamera, Vector3 } from 'three'
import { Set as Stage } from '../kit/director.mjs'
import { contacts } from '../kit/library/destination-contacts.mjs'
import { search } from '../kit/search.mjs'
import { landmarks, spot } from '../kit/stage.mjs'
import { destinationEntries } from './landmarks/catalog.mjs'
import { destinations, landmark } from './landmarks/recipes.mjs'
import views from './landmarks/views.json' with {type:'json'}
import library from '../kit/library/index.json' with {type:'json'}

const places=landmarks(), models=new Map(library.map(q=>[q.id,q]))
test('natural destinations and airport terminals share the map, catalogue and director',()=>{
  const entries=destinationEntries()
  assert.ok(entries.filter(e=>e.category==='nature').length>=100)
  assert.equal(entries.filter(e=>e.category==='airport').length,10)
  assert.deepEqual(Object.keys(views).sort(),Object.keys(destinations).sort())
  assert.deepEqual(Object.keys(contacts).sort(),Object.keys(destinations).sort())
  for(const entry of entries) {
    const {id,category,view}=entry, q=models.get(id), site=destinations[id]
    assert.ok(q && q.triangles>0 && q.size.every(n=>n>0),id)
    for(const k of Object.keys(entry))assert.deepEqual(q[k],entry[k],id+' '+k)
    assert.ok(view && Number.isFinite(view.angle) && view.elevation>0 && view.elevation<70,id)
    assert.equal(contacts[id].mass,site.mass,id)
    const jpg=readFileSync(new URL(`../kit/library/thumbs/${id}.jpg`,import.meta.url))
    assert.equal(jpg.readUInt16BE(),0xffd8,id)
    if(category==='transport') { assert.equal(places[id],undefined);continue }
    assert.deepEqual(places[id].at,site.at,id)
    assert.deepEqual(places[id].clear,site.clear,id)
    assert.equal(places[id].turn,site.turn,id)
    assert.ok(places[id].solid.length,id)
    const [lat,lon]=spot(id).split(',').map(Number)
    assert.ok(Math.abs(lat)<=85 && Math.abs(lon)<=180,id)
    const distance=Math.hypot(lat-site.at[0],(lon-site.at[1])*Math.cos(lat*Math.PI/180))*111320
    assert.ok(distance>=24 && distance<=401,id)
    const t={id,x:0,z:0,heading:0,group:true,middle:q.size[1]/2,size:q.size}
    const s=Object.assign(Object.create(Stage.prototype),{sights:[t],library:models,cam:{},o:{h:0}})
    s.vista(id)
    assert.ok(Object.values(s.cam).every(Number.isFinite),id)
    assert.ok(s.cam.y>t.middle && s.cam.z<0,id)
    assert.throws(()=>s.vista(t,0,0),RangeError)
  }
})

test('discover destinations and transport by their alternate names',()=>{
  for(const [words,id] of [['qomolangma','mount-everest'],['fujiyama','mount-fuji'],['BLR','bengaluru-airport'],['petrol pump','petrol-pump'],['passenger jet','passenger-jet']]) {
    assert.equal(search(library,words)[0]?.id,id,words)
  }
  assert.equal(spot('constructor'),'constructor')
})

test('vista fits off-centre apron and wingtips in portrait, square and landscape shots',()=>{
  const id='bengaluru-airport', {data,size}=landmark(id)
  const length=data.readUInt32LE(12), doc=JSON.parse(data.subarray(20,20+length)), box=new Box3()
  const positions=doc.meshes[0].primitives.map(({attributes})=>{
    const a=doc.accessors[attributes.POSITION], v=doc.bufferViews[a.bufferView]
    const p=new Float32BufferAttribute(new Float32Array(data.buffer,data.byteOffset+28+length+v.byteOffset,a.count*3),3)
    box.union(new Box3().setFromBufferAttribute(p))
    return p
  })
  const t={id,size,x:6,z:-14,y:1.5,turn:59,scale:.7,vistaGeometry:{center:box.getCenter(new Vector3()),positions}}
  for(const aspect of [9/16,1,16/9]) {
    const set=Object.assign(Object.create(Stage.prototype),{library:models,cam:{},o:{h:.31},tall:aspect<1,aspect})
    set.vista(t,13)
    const {x,y,z,tx,ty,tz,fov}=set.cam, camera=new PerspectiveCamera(fov,aspect,.16,1800)
    camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);camera.updateMatrixWorld()
    const up=new Vector3(0,1,0),origin=new Vector3(t.x,t.y,t.z),point=new Vector3()
    let extent=0
    for(const p of positions)for(let i=0;i<p.count;i++) {
      point.fromBufferAttribute(p,i).multiplyScalar(t.scale).applyAxisAngle(up,Math.PI-set.o.h-t.turn*Math.PI/180).add(origin).project(camera)
      extent=Math.max(extent,Math.abs(point.x),Math.abs(point.y))
    }
    assert.ok(Math.abs(extent-.88)<1e-5,`aspect ${aspect}: ${extent}`)
  }
})

test('portable destination models embed aligned colour, normal and roughness maps',()=>{
  for(const id of ['mount-everest','delhi-airport','petrol-station']) {
    const {data,size,triangles}=landmark(id)
    assert.deepEqual(size,models.get(id).size,id)
    assert.equal(triangles,models.get(id).triangles,id)
    const doc=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)))
    const textured=doc.materials.filter(m=>m.pbrMetallicRoughness.metallicRoughnessTexture)
    assert.ok(textured.length,id)
    for(const m of textured) {
      assert.ok(m.normalTexture && m.pbrMetallicRoughness.baseColorTexture,m.name)
    }
    assert.ok(doc.images.every(image=>Number.isInteger(image.bufferView) && !image.uri))
  }
})
