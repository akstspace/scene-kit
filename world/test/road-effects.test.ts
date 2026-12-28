import * as THREE from 'three'
import { expect, it, vi } from 'vitest'
import { vehicle } from '../src/meshes/vehicles'
import { rollingGeometry, scriptedCar } from '../src/meshes/vehicles/motion'
import { RoadEffects, roadAir, tracks, TRACKS } from '../src/effects/road'
import { Precipitation } from '../src/effects/precipitation'
import { prepareSunAtlas } from '../src/effects/shadow-cache'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { Traffic } from '../src/world/traffic'

function set() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(54, 1.77, .16, 200)
  const road = new RoadEffects(), group = new THREE.Group()
  scene.add(camera, road.group, group)
  camera.position.y = 1.5
  const update = (wet = 1, night = 1, height = 0) => road.update(scene, camera, night, wet, () => height)
  const car = scriptedCar(vehicle('sedan').near, .734)!
  const mesh = new THREE.InstancedMesh(car.geometry, new THREE.MeshStandardMaterial(), 1)
  group.add(mesh); group.position.z = -9
  return {scene, road, camera, car, group, update}
}

it('keeps projected lights and airborne water with the moving rig, including a reverse, a stop and a lift', () => {
  const {road, car, group, update} = set()
  update()
  expect(road.group.visible).toBe(false); expect(road.contacts).toEqual([])
  car.step(1,0,.1); update()
  expect(road.contacts).toHaveLength(4)
  expect(road.contacts.every(c => c.speed === 10 && c.dz === -1)).toBe(true)
  const [a,b] = road.lamps
  expect(a.position.z).toBeLessThan(-10.5); expect(a.position.x).toBeCloseTo(-b.position.x)
  expect(a.position.x).toBeLessThan(-.25); expect(a.position.y).toBeGreaterThan(.4)
  expect(a.target.position.z).toBeLessThan(-.97)
  expect(a.intensity).toBeGreaterThan(0); expect(a.decay).toBeGreaterThan(1)
  expect(roadAir.uCarCol.value[0].b).toBeCloseTo(a.intensity*a.color.b)
  expect(roadAir.uCarPos.value[0].w).toBe(a.distance)
  expect(roadAir.uShadowN.value).toBe(2)
  const tail = road.lamps[4], red = tail.intensity
  expect(red).toBeGreaterThan(0); expect(tail.color.r).toBeGreaterThan(10*tail.color.g)
  car.step(0,0,.1); update()
  expect(tail.intensity).toBeGreaterThan(red); expect(road.contacts).toEqual([])
  group.rotation.y = -Math.PI/2; group.scale.setScalar(1.5)
  car.step(-1,0,.1); update()
  expect(a.target.position.x).toBeGreaterThan(.97)
  expect(road.contacts.every(c => c.dx < -.99 && c.speed === 15)).toBe(true)
  expect(tracks.uTrackN.value).toBe(4)
  update(0); expect(road.contacts).toEqual([])
  update(0,0); expect(roadAir.uShadowN.value).toBe(0)
  // Brake pedal is still releasing in daylight. Only rear lights persist.
  expect(roadAir.uCarN.value).toBe(2)
  car.step(-1,0,.1,{brake:0}); update(0,0); expect(roadAir.uCarN.value).toBe(0)
  group.position.y = 1; update(); expect(road.contacts).toEqual([])
  group.position.y = -.12; update(1,1,-.12); expect(road.contacts).toHaveLength(4)
  group.visible = false; update(); expect(road.group.visible).toBe(false); expect(tracks.uTrackN.value).toBe(0)
})

it('reads automatic traffic instance rows, preserving single and twin headlamps with bounded resources', () => {
  const {scene, road, update} = set()
  for (const variant of [0,1]) {
    const {geometry, drive} = rollingGeometry(vehicle('tuktuk-in',variant).near, 12)
    const mesh = new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial(),12)
    scene.add(mesh)
    for (let i=0;i<12;i++) {
      mesh.setMatrixAt(i,new THREE.Matrix4().makeTranslation(-2,0,-6-i))
      drive.setXYZW(i,i*5,0,.3+.03*i,0); geometry.userData.road.speed[i] = 8
    }
    mesh.count = 1; update()
    expect(roadAir.uShadowN.value).toBe(variant+1)
    expect(road.lamps[0].position.x).toBeCloseTo(variant ? -2.257 : -2,2)
    expect(road.lamps[0].color.r).toBeGreaterThan(road.lamps[0].color.b)
    expect(road.contacts).toHaveLength(3)
    mesh.count = 12; update()
    expect(roadAir.uShadowN.value).toBe(4); expect(roadAir.uCarN.value).toBeLessThanOrEqual(6)
    expect(road.contacts).toHaveLength(TRACKS)
    scene.remove(mesh)
  }
})

it('follows traffic through instance repacking and LOD changes, including heads outside the camera frustum', () => {
  const {scene, road, camera} = set(), traffic = new Traffic()
  scene.add(traffic.group)
  const car = (x:number,z:number,seed:number,speed:number) => ({
    on:true, id:'sedan', shape:0, seed, paint:new THREE.Color(), x,y:0,z,heading:0,travel:0,steer:0,brake:0,speed,
  })
  const first = car(3,-11,.2,9), next = car(0,4,.5,6)
  const draw = (cars:ReturnType<typeof car>[]) => {
    Object.assign(traffic,{cars})
    ;(traffic as unknown as {draw(x:number,z:number,t:number):void}).draw(0,0,10)
    road.update(scene,camera,1,.95,()=>0,2)
    return road.contacts.map(c=>[c.seed,c.speed,c.x,c.z])
  }
  const both = draw([first,next])
  expect(both).toHaveLength(8)
  expect(roadAir.uShadowN.value).toBe(2)
  expect(road.lamps[0].position.z).toBeGreaterThan(0)
  expect(draw([next,first])).toEqual(both)
  next.on = false; first.z = -18
  expect(draw([first,next])).toHaveLength(4)
  expect(road.lamps[0].position.z).toBeLessThan(-19)
  first.z = -50
  expect(draw([first])).toHaveLength(0)
  expect(road.lamps[0].position.z).toBeLessThan(-51)
  expect(road.lamps[0].intensity).toBeGreaterThan(0)
  draw([]); expect(road.group.visible).toBe(false)
})

it('eases a pair out at the light budget boundary and reproduces the transition after a cut', () => {
  const {scene, road, update} = set()
  const {geometry, drive} = rollingGeometry(vehicle('sedan').near,3)
  const m = new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial(),3)
  scene.add(m)
  for (let i=0;i<3;i++) drive.setXYZW(i,0,0,.2*i,0)
  const intensity = (d:number) => {
    for (const [i,z] of [5,d,20].entries()) m.setMatrixAt(i,new THREE.Matrix4().makeTranslation(0,0,z))
    update()
    expect(road.lamps[2].intensity).toBe(road.lamps[3].intensity)
    return road.lamps[2].intensity
  }
  const full = intensity(12), fading = intensity(18)
  expect(fading).toBeGreaterThan(0); expect(fading).toBeLessThan(full)
  expect(intensity(20)).toBeCloseTo(0); expect(intensity(21)).toBeLessThan(fading)
  intensity(54); expect(intensity(18)).toBe(fading)
})

it('disables the rig indoors and clears comparison textures when a light leaves', () => {
  const {scene, road, car, camera, update} = set()
  car.step(1,0,.1); update()
  const map = new THREE.WebGLRenderTarget(16,16)
  map.depthTexture = new THREE.DepthTexture(16,16)
  road.lamps[0].shadow.map = map
  road.bindShadows()
  expect(roadAir.uCarShadow.value[0]).toBe(map.depthTexture)
  road.update(scene,camera,1,1,()=>0,4,false); road.bindShadows()
  expect(roadAir.uCarShadow.value.every(t=>!t)).toBe(true)
  expect([roadAir.uShadowN.value,roadAir.uCarN.value,tracks.uTrackN.value]).toEqual([0,0,0])
  map.dispose()
})

it('draws depth from each selected lens before the street mirror, restoring all layers', () => {
  const {road, scene, camera, car, update} = set()
  const sun = new SunLight(); sun.castShadow = true; sun.shadow.camera.layers.enable(30); scene.add(sun)
  car.step(.35,0,.04); update()
  const render = vi.fn(() => {
    for (const lamp of road.lamps.filter(l=>l.castShadow)) {
      expect(lamp.layers.test(camera.layers)).toBe(true)
      expect(lamp.shadow.camera.layers.isEnabled(30)).toBe(true)
      expect(lamp.shadow.camera.layers.isEnabled(0)).toBe(true)
    }
  })
  const gl = {shadowMap:{enabled:true,needsUpdate:true,autoUpdate:false},render}
  prepareSunAtlas(gl as unknown as THREE.WebGLRenderer,scene,camera,sun,road.lamps)
  expect(render).toHaveBeenCalledOnce(); expect(road.lamps.every(l=>l.layers.mask===1)).toBe(true)
})

it('replays droplets and mist on residual water without rain or simulation RNG', () => {
  const {camera, car, road, update} = set()
  car.step(.5,0,.05); update()
  const layer = new THREE.Scene(), field = new Precipitation(layer)
  const weather = {rain:0,snow:0,hail:0,wind:0,windDirection:0,gusts:0,seed:67,groundY:0}
  function draw(time: number) {
    field.update(camera,time,weather,road.contacts)
    const g = (layer.children[0] as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry
    const {drop, appearance} = g.attributes
    return Array.from({length:g.instanceCount},(_,i)=>[drop.getX(i),drop.getY(i),drop.getZ(i),appearance.getX(i)])
  }
  const before = draw(5)
  expect(new Set(before.map(p=>p[3]))).toEqual(new Set([3,4]))
  expect(before.every(p=>p[1]>0 && p[1]<.65)).toBe(true)
  const random = vi.spyOn(Math,'random')
  try {
    expect(draw(6)).not.toEqual(before); draw(101); update()
    expect(draw(5)).toEqual(before); expect(random).not.toHaveBeenCalled()
  } finally { random.mockRestore(); field.dispose() }
})
