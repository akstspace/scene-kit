import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { hornClass, mixVehicles, vehicleBankPath } from './vehicle-mix.mjs'
import { openSfxLibrary } from './sfx-library.mjs'
import { RATE } from './sound.mjs'

const bundled = fileURLToPath(new URL('./library/vehicle-audio/', import.meta.url))

test('bank discovery prefers an explicit selection over the user data directory and bundled bank', t => {
  const root = mkdtempSync(join(tmpdir(), 'vehicle-data-'))
  t.after(() => rmSync(root, { recursive:true, force:true }))
  const env = { XDG_DATA_HOME:root }, local = join(root, 'scene-kit', 'vehicle-audio')
  assert.equal(vehicleBankPath(env), bundled)
  mkdirSync(local, { recursive:true }); writeFileSync(join(local,'index.json'), '[]')
  assert.equal(vehicleBankPath(env), local)
  env.SCENE_KIT_VEHICLE_AUDIO = join(root,'unavailable')
  assert.equal(vehicleBankPath(env), env.SCENE_KIT_VEHICLE_AUDIO)
})

const frame = RATE / 25
const constant = new Float32Array(128).fill(1)
const periodic = Float32Array.from({ length:256 }, (_, i) => Math.sin(2 * Math.PI * i / 32))
const row = (i, distance = 6, pan = 0, speed = 10, level = 1) => [i, distance, pan, speed, level]
const track = (samples, model = 'sedan', id = 'p0') => ({ id, model, samples })
function mix(samples, { model, id, frames = 4, horns = [], clip = constant, gain = 1, duck } = {}) {
  const l = new Float32Array(frame * frames), r = new Float32Array(l.length), reads = []
  mixVehicles(l, r, 0, 25, frames, { tracks:[track(samples, model, id)], horns }, gain, duck, name => {
    reads.push(name)
    return clip
  })
  return { l, r, reads }
}
const rms = a => Math.sqrt(a.reduce((sum, x) => sum + x*x, 0) / a.length)
const crossings = a => a.reduce((n, x, i) => n + Number(x > 0 && a[i-1] <= 0), 0)
const silent = a => a.every(x => x === 0)

test('the bundled vehicle bank decodes for every model and signal without local overrides', () => {
  const catalog = JSON.parse(readFileSync(new URL('./library/index.json', import.meta.url)))
  const models = catalog.filter(q => q.kind === 'vehicle' || q.kind === 'boat').map(q => q.id)
  const ids = new Set(models.flatMap(id => [`drive-${id}`, `horn-${hornClass(id)}`]))
  ids.add('drive-metro-open'); ids.add('drive-metro-tunnel')
  const bank = openSfxLibrary(RATE, {}, bundled)
  const rows = bank.listSfx()
  assert.deepEqual(new Set(rows.map(q => q.id)), ids)
  assert.deepEqual(readdirSync(bundled).sort(), ['index.json', ...rows.map(q => q.file)].sort())
  for (const { id, loop, duration } of rows) {
    assert.equal(loop, id.startsWith('drive-'), id)
    const pcm = bank.sfx(id)
    assert.equal(pcm.length, Math.round(RATE * duration), id)
    assert.ok(rms(pcm) > .01, id)
    assert.ok(pcm.every(x => Math.abs(x) < 1), id)
  }
})

test('catalog models use exact drive IDs and share only matching horn classes', () => {
  const catalog = JSON.parse(readFileSync(new URL('./library/index.json', import.meta.url)))
  const models = catalog.filter(q => q.kind === 'vehicle' || q.kind === 'boat').map(q => q.id)
  const tracks = models.map(model => track([row(0)], model, model))
  tracks.push(track([row(0)], 'sedan', 'another'))
  const horns = tracks.map(({ id }) => ({ id, at:0, gain:1 })), reads = []
  mixVehicles(new Float32Array(16), new Float32Array(16), 0, 25, 1, { tracks, horns }, 1, null, name => {
    reads.push(name)
    return constant
  })
  const classes = ['sedan','compact','vintage','taxi','truck','bus','scooter','motorbike','tuktuk','cycle','ferry','small-boat']
  assert.deepEqual(reads.sort(), [...models.map(m => 'drive-'+m), ...classes.map(c => 'horn-'+c)].sort())
  for (const [model, name] of Object.entries({ 'rickshaw-in':'cycle', 'taxi-jp':'taxi', 'school-bus-us':'bus',
    'boat-row':'small-boat', 'boat-vaporetto':'ferry', 'vocho-mx':'vintage', 'delivery-us':'truck' })) {
    assert.equal(hornClass(model), name)
  }
})

test('muted, absent and stationary sources do not open the bank', () => {
  const parked = [row(0, 3, 0, 0), row(1, 9, 0, 0)]
  const horns = [{ id:'p0', at:0, gain:0 }, { id:'p0', at:.16, gain:1 }, { id:'p1', at:0, gain:1 }]
  assert.deepEqual(mix(parked, { horns }).reads, [])
  assert.deepEqual(mix([row(0)], { gain:0 }).reads, [])
  assert.deepEqual(mix([row(0, 6, 0, 2, 0)]).reads, [])
  assert.deepEqual(mix([row(4)]).reads, [])
  assert.deepEqual(mix([row(2, 6, 0, 0)], { horns:[{ id:'p0', at:0, gain:1 }] }).reads, [])
})

test('a parked vehicle can sound its horn once, following pan from the exact cue sample', () => {
  const samples = [-1, -1, 1, 1].map((p, i) => row(i, 6, p, 0))
  const clip = new Float32Array(frame * 2).fill(1), at = .017
  const horns = [{ id:'p0', at, gain:1 }]
  const { l, r, reads } = mix(samples, { horns, clip, model:'taxi-in' })
  const onset = Math.round(at*RATE)
  assert.deepEqual(reads, ['horn-taxi'])
  assert.ok(silent(l.subarray(0, onset)) && l[onset+1] > 0)
  assert.ok(l[frame-1] > 0 && r[frame-1] === 0)
  assert.ok(r[2*frame] > 0 && l[2*frame] === 0)
  assert.ok(silent(r.subarray(onset + clip.length)) && silent(l.subarray(onset + clip.length)))
  const quieter = mix(samples, { horns:[{ ...horns[0], auto:true, gain:.25 }], clip, model:'taxi-in' })
  assert.equal(quieter.r[2*frame], r[2*frame] / 4)
})

test('loop and horn fade across gaps without extending the horn or interpolating missing positions', () => {
  const samples = [row(0), row(2), row(3)]
  const { l } = mix(samples)
  assert.ok(l[500] > 0 && l[2*frame+500] > 0)
  assert.ok(silent(l.subarray(frame-1, 2*frame+1)))
  const parked = samples.map(([i]) => row(i, 6, 0, 0))
  const horn = mix(parked, { horns:[{ id:'p0', at:0, gain:1 }], clip:new Float32Array(frame*2+500).fill(1) })
  assert.ok(horn.l[500] > 0 && horn.l[2*frame+300] > 0)
  assert.ok(silent(horn.l.subarray(frame, 2*frame)) && silent(horn.l.subarray(2*frame+500)))
})

test('fractional shot boundaries, existing mix, placement gain and speech mask use film time', () => {
  const start = .031, fps = 29.97, begin = Math.round(start*RATE), end = Math.round((start + 2/fps)*RATE)
  const left = new Float32Array(end+19).fill(.125), right = left.slice()
  const duck = new Float32Array(left.length).fill(1)
  duck[begin+600] = .25
  const samples = [row(0, 6, 0, 10, .5), row(1, 6, 0, 10, .5), row(2)]
  mixVehicles(left, right, start, fps, 2, { tracks:[track(samples)], horns:[] }, .5, duck, () => constant)
  assert.deepEqual(left, right)
  assert.ok(left.subarray(0, begin+1).every(v => v === .125) && left.subarray(end-1).every(v => v === .125))
  const ref = mix([row(0)]).l[600]
  assert.ok(Math.abs(left[begin+599] - .125 - ref/4) < 1e-7)
  assert.ok(Math.abs(left[begin+600] - .125 - ref/16) < 1e-7)
})

test('equal power pan, near-field softening, distance rolloff and high-frequency loss', () => {
  const read = (distance, pan, clip) => mix([row(0, distance, pan)], { clip })
  const centre = read(6, 0), side = read(6, 1), near = read(0, 1), far = read(60, 0)
  assert.ok(silent(side.l) && Math.abs(rms(side.r) - Math.SQRT2*rms(centre.r)) < 1e-6)
  assert.deepEqual(near.l, near.r)
  assert.ok(rms(near.l) > rms(centre.l) && rms(near.l) < 2*rms(centre.l))
  assert.ok(rms(far.l) < .2*rms(centre.l))
  const fast = Float32Array.of(-1, 1, -1, 1, -1, 1, -1, 1)
  const brightness = d => rms(read(d, 0, fast).l) / rms(read(d, 0).l)
  assert.ok(brightness(60) < .5*brightness(6) && brightness(0) < brightness(6))
})

test('speed affects pitch and level, with no pedalling or rowing at rest', () => {
  const steady = speed => mix([0,1,2,3].map(i => row(i, 6, 0, speed)), { clip:periodic }).l
  const slow = steady(2), fast = steady(20)
  assert.ok(rms(fast) > rms(slow) && crossings(fast) > 1.3*crossings(slow))
  const stop = [row(0), row(1, 6, 0, 0), row(2, 6, 0, 0)]
  for (const model of ['bike-share','rickshaw-in','boat-row','boat-gondola']) {
    const { l } = mix(stop, { model })
    assert.ok(l[500] > 0 && silent(l.subarray(frame)), model)
  }
})

test('listener-relative Doppler distinguishes approach from recession and ignores cuts', () => {
  const count = distances => crossings(mix(distances.map((d,i) => row(i, d)), { clip:periodic }).l)
  const steady = count([6,6,6,6])
  assert.ok(count([12,10,8,6]) > steady * 1.08)
  assert.ok(count([6,8,10,12]) < steady * .93)
  assert.ok(Math.abs(count([6,100,6,100]) - steady) < 6)
})

test('loop seam is smoothed, phase is repeatable per source, and PCM is never mutated', () => {
  const clip = Float32Array.from({ length:256 }, (_, i) => i/128-1), original = clip.slice()
  const play = id => mix([row(0), row(1)], { clip, id }).l
  const a = play('c1')
  assert.deepEqual(a, play('c1'))
  assert.notDeepEqual(a, play('c2'))
  assert.deepEqual(clip, original)
  const peakStep = a.reduce((peak, v, i) => Math.max(peak, Math.abs(v - (a[i-1] ?? 0))), 0)
  assert.ok(peakStep < rms(a) * .25)
})

test('a clipped beginning advances the horn clock and bounds writes to the shorter channel', () => {
  const left = new Float32Array(3*frame), right = new Float32Array(frame)
  const parked = track([0,1,2,3].map(i => row(i, 6, 0, 0)))
  const take = { tracks:[parked], horns:[{ id:'p0', at:.02, gain:1 }] }
  const clip = new Float32Array(2*frame).fill(1)
  mixVehicles(left, right, -.09, 25, 4, take, 1, null, () => clip)
  assert.ok(left[100] > 0 && silent(left.subarray(Math.round(.01*RATE))))
  mixVehicles(left, right, 0, 25, 4, take, 1, null, () => clip)
  assert.ok(right[frame-300] > 0 && silent(left.subarray(frame)))
})

test('a missing recording propagates the reader error', () => {
  const take = { tracks:[track([row(0)], 'boat-dinghy')], horns:[] }
  assert.throws(() => mixVehicles(new Float32Array(16), new Float32Array(16), 0, 25, 1, take, 1, null,
    name => { throw new Error('Missing ' + name) }), /Missing drive-boat-dinghy/)
})
