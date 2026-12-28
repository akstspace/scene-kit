import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { check } from './check.mjs'
import { Set as Stage, Thing } from './director.mjs'
import catalog from './library/index.json' with { type:'json' }
import { RATE, writeWav } from './sound.mjs'
import { listener, vehicleRecorder, vehicleSettings } from './vehicle-tracks.mjs'

const library = new Map(catalog.map(q => [q.id, q]))
test('metro cars use distinct spatial loops, respect tunnel cover and stay out of horn queues', () => {
  const S=stage(false), recorder=vehicleRecorder(S), car={id:'1:0',x:-8,y:10,z:0,speed:14}
  const gt={world:{metro:{cars:[car]}},traffic:{group:{visible:false}},crowd:{walkers:{riders:[]}}}
  recorder.record(0,gt)
  car.y=-12;car.x=6;recorder.record(1,gt)
  S.cam.y=-10;recorder.record(2,gt)
  car.speed=0
  for(let i=3;i<40;i++)recorder.record(i,gt)
  const {tracks,horns}=recorder.finish()
  assert.deepEqual(horns,[])
  assert.deepEqual(tracks.map(q=>q.model),['metro-open','metro-tunnel'])
  assert.ok(tracks[0].samples[0][2]<0 && tracks[1].samples[0][2]>0)
  assert.ok(tracks[1].samples[0][4]<tracks[1].samples[1][4]*.05)
})
function stage(studio = true) {
  return Object.assign(Object.create(Stage.prototype), {
    film:{ studio, vehicleSound:true }, fps:10, live:true, library, floor:0, o:{ x:0, z:0, h:0 },
    cam:{ x:0, y:1, z:0, tx:0, ty:1, tz:-5 }, actors:new Map(), things:[], props:[],
  })
}
function place(S, id, x = 0, z = 0) {
  const q = Object.assign(Object.create(Thing.prototype), { set:S, id, show:true, x, z, v:0,
    size:library.get(id).size, heading:0, ground:0, up:0, scale:1, group:{ visible:true }, pose() {} })
  S.things.push(q)
  return q
}
function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kit-vehicles-'))
  t.after(() => rmSync(dir, { recursive:true, force:true }))
  return dir
}

test('vehicle sound is opt-in; shot levels replace film levels and the master gates horns', () => {
  const film = { vehicleSound:.7, trafficHorns:.4 }
  assert.deepEqual(vehicleSettings({}), { gain:0, autoHorns:0 })
  assert.deepEqual(vehicleSettings({}, { vehicleSound:true }), { gain:1, autoHorns:1 })
  assert.deepEqual(vehicleSettings(film, { vehicleSound:.2 }), { gain:.2, autoHorns:.4 })
  assert.deepEqual(vehicleSettings(film, { trafficHorns:false }), { gain:.7, autoHorns:0 })
  assert.deepEqual(vehicleSettings(film, { vehicleSound:0, trafficHorns:true }), { gain:0, autoHorns:0 })
  for (const value of [-.1, 1.1, NaN, Infinity, null, '1']) {
    assert.throws(() => vehicleSettings(film, { vehicleSound:value }), /vehicleSound/)
    assert.throws(() => vehicleSettings({ trafficHorns:value }), /trafficHorns/)
  }
})

test('dry run checks even overridden film settings, shot and placement options, and live changes', async t => {
  const file = join(temp(t), 'film.mjs')
  writeFileSync(file, `export default { studio:true, physics:false, vehicleSound:2, shots:[
    { id:'valid', vehicleSound:true, setup(S){S.car=S.put('sedan',5,0,{vehicleSound:.3});S.listenTo(S.car)},
      frame(S){S.horn(S.car)} },
    { id:'shot', trafficHorns:'yes', frame(){} },
    { id:'placement', setup(S){S.put('boat-row',5,0,{vehicleSound:null})}, frame(){} },
    { id:'change', setup(S){S.car=S.put('sedan')}, frame(S,t){if(t>0) S.car.vehicleSound=-1} },
    { id:'cue', setup(S){S.car=S.put('sedan')}, frame(S){S.horn(S.car,{at:-1})} }
  ]}`)
  const { errors } = await check(file)
  assert.equal(errors.length, 5, errors.join('\n'))
  for (const prefix of ['film: vehicleSound', 'shot: trafficHorns', 'placement: vehicleSound',
    'change: vehicleSound', 'cue: Invalid horn']) {
    assert.ok(errors.some(e => e.startsWith(prefix)), prefix)
  }
})

test('listenTo follows a moving actor or prop, keeps camera-relative pan and resets to camera', () => {
  const S = stage(), car = place(S, 'sedan', 3), prop = place(S, 'crates', 5)
  const actor = { actor:true, name:'observer', x:1, z:0, bodyHeight:2, ground:1, up:.5 }
  S.actors.set(actor.name, actor)
  const take = vehicleRecorder(S), y = car.size[1]*.4
  S.cam.y = y
  take.record(0)
  S.listenTo(actor)
  assert.deepEqual(listener(S), { x:1, y:1.5 + 2*.93, z:0 })
  take.record(1)
  actor.x = 7
  take.record(2)
  S.listenTo(prop)
  prop.up = 1
  assert.deepEqual(listener(S), { x:5, y:prop.middle, z:0 })
  take.record(3)
  S.listenTo({ x:5, y, z:0 })
  S.cam.tz = 5
  take.record(4)
  S.listenTo()
  take.record(5)
  const [a,b,c,d,e,f] = take.finish().tracks[0].samples
  assert.deepEqual(a, [0,3,1,0,1])
  assert.ok(b[2] > 0 && c[2] < 0 && c[1] > b[1])
  assert.equal(d[1], Math.hypot(-2, y-prop.middle, 0))
  assert.deepEqual(e, [4,2,1,0,1])
  assert.deepEqual(f, [5,3,-1,0,1])
  for (const q of [null, { ...actor }, { x:0, z:0 }, { x:0, y:NaN, z:0 }]) assert.throws(() => S.listenTo(q), /listenTo/)
  S.listenTo(actor); actor.z = Infinity
  assert.throws(() => take.record(6), /listener/)
})

test('post-step capture reads authored vehicles, physics, street traffic and both kinds of riders', t => {
  const S = stage(false), car = place(S, 'sedan'), boat = place(S, 'boat-row')
  car.vehicleSound = .5
  const actor = { name:'rider', show:true, ride:true, x:0, z:0, heading:0, face:null, dressed:true, tall:1,
    rolled:0, act:{}, p:{ act:{}, steps:{ feet:[] } } }
  S.actors.set(actor.name, actor)
  const taxi = { on:true, id:'taxi-jp', seed:7, x:0, y:0, z:0, long:4, heading:0 }
  const bike = { on:true, id:2, life:3, x:0, y:0, z:0, fade:.8 }
  const world = globalThis.gt = {
    roamer:{}, traffic:{ group:{ visible:true }, cars:[taxi] },
    crowd:{ walkers:{ riders:[bike] }, self(dt, at){ this.me.y = at.y } },
    waves(){}, lens(){}, weather(){}, setHour(){}, effects(){},
    step(){ taxi.x -= 2; taxi.speed = 8; bike.x++; bike.speed = 3 },
  }
  t.after(() => { delete globalThis.gt })
  S.simulation = { controls:q => q === boat, advance(){ boat.x += 2; boat.v = 5 } }
  const take = vehicleRecorder(S)
  for (let i = 0; i < 2; i++) {
    car.to(0, i); actor.x = -.5*i
    S.step(false, i/S.fps)
    take.record(i, world)
  }
  const { tracks } = take.finish()
  assert.equal(tracks.length, 5)
  for (const [id, model, x, speed, gain] of [
    ['p0','sedan',1,10,.5], ['p1','boat-row',4,5,1], ['a:rider','bike-road',-.5,5,1],
    ['c0:7','taxi-jp',-4,8,.82], ['r2:3','bike-road',2,3,.7*.8],
  ]) {
    const track = tracks.find(q => q.id === id)
    assert.equal(track.model, model)
    assert.deepEqual(track.samples.map(q => q[0]), [0,1])
    const [,distance,pan,v,level] = track.samples[1]
    // Inside one metre (the authored rider), pan uses a one-metre denominator.
    assert.ok(Math.abs(Math.max(1, distance)*pan-x) < 1e-8, id)
    assert.deepEqual([v,level], [speed,gain])
  }
})

test('only visible, nearby, unheld and audible placements contribute tracks', () => {
  const S = stage(), take = vehicleRecorder(S)
  for (const options of [{ show:false }, { held:true }, { group:{ visible:false } }, { x:121 }, { vehicleSound:0 }]) {
    Object.assign(place(S, 'sedan'), options)
  }
  take.record(0)
  assert.deepEqual(take.finish().tracks, [])
  S.things.at(-1).vehicleSound = 2
  assert.throws(() => take.record(1), /vehicleSound/)
})

test('hard braking behind traffic respects both the street and driver cooldowns', () => {
  const S = stage(false), a = place(S, 'sedan'), b = place(S, 'hatch', 4)
  const cars = [0,4].map(x => ({ id:'sedan', on:true, seed:x, x, y:0, z:-6, long:4, heading:0, speed:0 }))
  const world = { traffic:{ group:{ visible:true }, cars }, crowd:{ walkers:{ riders:[] } } }
  const take = vehicleRecorder(S, .5)
  // Keep moving between brakes, so these cannot be queue responses.
  for (let i = 0; i <= 91; i++) {
    a.v = [1,80,91].includes(i) ? 3 : 6
    b.v = i === 35 ? 4 : i === 36 ? 3 : 6
    take.record(i, world)
  }
  assert.deepEqual(take.finish().horns, [
    { id:'p0', at:.1, gain:.44, auto:true }, { id:'p1', at:3.6, gain:.44, auto:true },
    { id:'p0', at:9.1, gain:.44, auto:true },
  ])
})

test('a stopped street driver warns once per queue; empty parked props and adjacent lanes stay quiet', () => {
  const S = stage(false)
  place(S, 'sedan', 0, -6)
  place(S, 'sedan', 5); place(S, 'sedan', 5, -6)
  const car = { id:'hatch', on:true, seed:9, x:-3, y:0, z:0, long:4, heading:0, speed:0 }
  const world = { traffic:{ group:{ visible:true }, cars:[car] }, crowd:{ walkers:{ riders:[] } } }
  const take = vehicleRecorder(S)
  for (let i = 0; i < 180; i++) {
    if (i === 40) car.x = 0
    take.record(i, world)
  }
  assert.deepEqual(take.finish().horns, [{ id:'c0:9', at:6.5, gain:.62, auto:true }])
})

test('manual cues ignore rehearsal, latch per vehicle and key, validate options and retain sub-frame times', () => {
  const S = stage(), car = place(S, 'sedan'), boat = place(S, 'boat-row'), prop = place(S, 'crates')
  S.shot = { trafficHorns:false }
  const take = vehicleRecorder(S)
  place(S, 'sedan', 0, -6)
  S.live = false
  assert.equal(S.horn(car), false)
  S.live = true; S.speechTime = .2
  assert.equal(S.horn(car, { gain:0 }), false)
  assert.equal(S.horn(car), true)
  assert.equal(S.horn(car), false)
  assert.equal(S.horn(boat), true)
  assert.equal(S.horn(car, { key:'again', at:.275, gain:.5 }), true)
  for (const q of [prop, { ...car }, null]) assert.throws(() => S.horn(q), /vehicle or boat/)
  for (const options of [null, [], 1, { key:' ' }, { key:3 }, { at:-1 }, { at:NaN }, { gain:2 }, { gain:-1 }, { gain:Infinity }]) {
    assert.throws(() => S.horn(car, options), /horn/)
  }
  take.record(2)
  car.v = 6; take.record(20)
  car.v = 0; take.record(21)
  assert.deepEqual(take.finish().horns, [
    { id:'p0', at:.2, gain:1 }, { id:'p1', at:.2, gain:1 }, { id:'p0', at:.275, gain:.5 },
  ])
})

test('only a manual cue audible at its onset suppresses a nearby traffic horn', () => {
  for (const mode of ['audible','hidden','muted']) {
    const S = stage(), car = place(S, 'sedan'), manual = place(S, 'hatch', 5)
    place(S, 'sedan', 0, -6)
    const take = vehicleRecorder(S)
    S.horn(manual, { at:.15 })
    car.v = 6; take.record(0)
    manual.show = mode !== 'hidden'; manual.vehicleSound = mode !== 'muted'
    car.v = 0; take.record(1)
    manual.show = true; manual.vehicleSound = true; take.record(2)
    assert.deepEqual(take.finish().horns, mode === 'audible'
      ? [{ id:'p1', at:.15, gain:1 }]
      : [{ id:'p0', at:.1, gain:.88, auto:true }], mode)
  }
})

test('WAV writer preserves mono and interleaves stereo PCM with matching header sizes', t => {
  const file = join(temp(t), 'test.wav'), left = Float32Array.of(0,.5), right = Float32Array.of(-.5,0)
  const level = Math.round(Math.tanh(.5)*32000)
  for (const [channels, expected] of [[1,[0,level]], [2,[0,-level,level,0]]]) {
    writeWav(file, left, channels === 2 ? right : undefined)
    const b = readFileSync(file), stride = channels*2
    assert.equal(b.toString('ascii', 0, 4), 'RIFF')
    assert.equal(b.readUInt32LE(4), b.length-8)
    assert.equal(b.toString('ascii', 8, 16), 'WAVEfmt ')
    assert.equal(b.readUInt16LE(20), 1)
    assert.equal(b.readUInt16LE(22), channels)
    assert.equal(b.readUInt32LE(24), RATE)
    assert.equal(b.readUInt32LE(28), RATE*stride)
    assert.equal(b.readUInt16LE(32), stride)
    assert.equal(b.readUInt16LE(34), 16)
    assert.equal(b.toString('ascii', 36, 40), 'data')
    assert.equal(b.readUInt32LE(40), left.length*stride)
    assert.equal(b.length, 44 + left.length*stride)
    assert.deepEqual(expected.map((_,i) => b.readInt16LE(44+2*i)), expected)
  }
  assert.throws(() => writeWav(file, left, right.subarray(1)), /same length/)
})
