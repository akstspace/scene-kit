import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openSfxLibrary } from './sfx-library.mjs'
import { RATE } from './sound.mjs'

const bundled = fileURLToPath(new URL('./library/vehicle-audio/', import.meta.url))
// Keep locally generated banks outside the checkout. An explicit selection
// must never silently use different recordings when it is missing or invalid.
export function vehicleBankPath(env = process.env) {
  if (env.SCENE_KIT_VEHICLE_AUDIO) return resolve(env.SCENE_KIT_VEHICLE_AUDIO)
  const root = isAbsolute(env.XDG_DATA_HOME || '') ? env.XDG_DATA_HOME : join(homedir(), '.local', 'share')
  const local = join(root, 'scene-kit', 'vehicle-audio')
  return existsSync(join(local, 'index.json')) ? local : bundled
}

let library, folder, metroLibrary
export function vehicleBank() {
  const path = vehicleBankPath()
  if (path !== folder) {
    if (!existsSync(join(path, 'index.json'))) throw new Error(`Missing vehicle sound bank at ${path}. Set SCENE_KIT_VEHICLE_AUDIO to the directory containing index.json, or disable vehicleSound.`)
    library = openSfxLibrary(RATE, {}, path)
    folder = path
  }
  return library
}
function defaultReader(name) {
  const bank = vehicleBank()
  // The original optional local bank predates rail. Preserve explicit bank selection.
  if (!process.env.SCENE_KIT_VEHICLE_AUDIO && name.startsWith('drive-metro-') && !Object.hasOwn(bank.NOISES, name)) {
    metroLibrary ??= openSfxLibrary(RATE, {}, bundled)
    return metroLibrary.sfx(name)
  }
  if (!Object.hasOwn(bank.NOISES, name)) throw new Error(`Missing vehicle sound ${name} in ${folder}`)
  return bank.sfx(name)
}

const ferries = new Set(['boat-barge', 'boat-vaporetto', 'boat-bateau', 'boat-canal', 'boat-house',
  'boat-dhow', 'boat-yakata', 'boat-kettuvallam'])
const silentAtRest = new Set(['boat-row', 'boat-gondola', 'boat-trajinera', 'boat-sampan', 'boat-shikara',
  'boat-sloop', 'boat-yacht', 'city-ev'])

export function hornClass(model) {
  if (model.startsWith('boat-')) return ferries.has(model) ? 'ferry' : 'small-boat'
  if (model.startsWith('bike-') || model === 'rickshaw-in') return 'cycle'
  if (model.startsWith('taxi-')) return 'taxi'
  if (model.startsWith('tuktuk-')) return 'tuktuk'
  if (model.startsWith('bus-') || model === 'school-bus-us') return 'bus'
  if (model === 'motorbike' || model === 'scooter') return model
  if (['truck-box', 'delivery-us', 'sprinter-ae', 'songthaew-th', 'dolmus-tr', 'van', 'pickup', 'keitruck'].includes(model)) return 'truck'
  if (['hatch', 'kei', 'city-ev'].includes(model)) return 'compact'
  if (model === 'ambassador-in' || model === 'vocho-mx') return 'vintage'
  return 'sedan'
}

// Stable per placement, independent of the order of other traffic or cues.
function phase(id) {
  let hash = 2166136261
  for (const ch of id) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619)
  return (Math.imul(hash ^ (hash >>> 16), 0x85ebca6b) >>> 0) / 2**32
}

// Blend the tail into the head once per model. Leave the reader's PCM intact.
function loop(source) {
  const overlap = Math.min(Math.round(.05 * RATE), Math.floor(source.length / 4))
  const period = source.length - overlap, pcm = source.slice(0, period)
  for (let i = 0; i < overlap; i++) {
    const w = .5 + .5 * Math.cos(Math.PI * i / overlap)
    pcm[i] += w * (source[period+i] - pcm[i])
  }
  return pcm
}

function controls([, distance, pan, speed, level], voice) {
  const { horn, cruise, idle } = voice
  const load = horn ? 0 : Math.min(1, speed / cruise)
  const moving = idle ? .23 + .77 * Math.sqrt(load) : Math.min(1, speed / .8) * (.45 + .55 * load)
  // A finite source width keeps a listener riding the vehicle near centre.
  const width = Math.min(1, distance / 3)
  const cutoff = (6000 + 10000 * width) / (1 + distance / 11)
  const rolloff = Math.min(1, Math.max(0, (120-distance) / 30)) / Math.hypot(1, distance / 6)
  return {
    gain: level * rolloff * (horn ? 1 : moving),
    pan: Math.max(-1, Math.min(1, pan)) * width,
    alpha: 1 - Math.exp(-2 * Math.PI * cutoff / RATE),
    rate: horn ? 1 : .76 + .56 * load,
  }
}

// Find the frame containing a horn cue without walking the entire track per cue.
function locate(samples, time, frameAt) {
  let lo = 0, hi = samples.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (frameAt(samples[mid][0] + 1) <= time) lo = mid + 1
    else hi = mid
  }
  return lo
}

function play(mix, voice, pcm) {
  const { left, right, end, frameAt, fps, duck } = mix
  const { samples, first, at, horn, gain, id } = voice
  let pos = horn ? 0 : phase(id) * pcm.length, filtered = 0
  let a = controls(samples[first], voice), entering = true, doppler = 1
  for (let j = first; j < samples.length; j++) {
    const [frame, distance] = samples[j], next = samples[j+1]
    const start = frameAt(frame), stop = frameAt(frame + 1)
    if (start >= end || (horn && pos >= pcm.length)) break
    const contiguous = next && next[0] === frame + 1
    const radial = contiguous ? (next[1] - distance) * fps : 0
    // A listener cut or teleport is not a supersonic pass.
    const leaving = !contiguous || Math.abs(radial) > 100 || stop >= end
    if (entering) doppler = 1
    if (!leaving) doppler = 343 / (343 + Math.max(-70, Math.min(70, radial)))
    const b = leaving ? a : controls(next, voice)
    const from = Math.max(start, at, 0), to = Math.min(stop, end)
    const step = 1 / (stop - start)
    // Advance through a clipped beginning at the average of the skipped rates.
    const begin = Math.max(start, at)
    if (begin < 0) {
      const skipped = Math.min(0, stop) - begin
      const mid = (begin - start + (skipped - 1) / 2) * step
      pos += skipped * doppler * (a.rate + (b.rate-a.rate)*mid)
      if (!horn) pos %= pcm.length
      else if (pos >= pcm.length) return
    }
    if (entering) filtered = 0
    for (let i = from; i < to; i++) {
      const t = (i-start) * step
      const k = Math.floor(pos), v = pcm[k], w = pcm[k+1] ?? (horn ? 0 : pcm[0])
      filtered += (v + (w-v) * (pos-k) - filtered) * (a.alpha + (b.alpha-a.alpha)*t)
      const pan = a.pan + (b.pan-a.pan)*t
      let fade = 1
      if (entering) fade = Math.min(fade, (i-start) / (.006*RATE))
      if (leaving) fade = Math.min(fade, (to-1-i) / (.006*RATE))
      if (horn) fade = Math.min(fade, (i-at) / (.002*RATE), (pcm.length-pos) / (.004*RATE))
      const value = filtered * gain * (a.gain + (b.gain-a.gain)*t) * fade * (duck?.[i] ?? 1)
      left[i] += value * Math.sqrt(.5 * (1-pan))
      right[i] += value * Math.sqrt(.5 * (1+pan))
      pos += doppler * (a.rate + (b.rate-a.rate)*t)
      if (pos >= pcm.length) {
        if (horn) return
        pos %= pcm.length
      }
    }
    if (!next) break
    // Missing frames stay silent. A returning source never restarts a horn.
    if (!contiguous) {
      pos += frameAt(next[0]) - stop
      if (!horn) pos %= pcm.length
    }
    entering = leaving
    a = leaving ? controls(next, voice) : b
  }
}

/** Add shot-relative recorder tracks to the full film's stereo mix. */
export function mixVehicles(left, right, start, fps, frames, take, gain, duck, readClip = defaultReader) {
  if (!gain || !take?.tracks.length || frames <= 0) return
  const frameAt = frame => Math.round((start + frame / fps) * RATE)
  const end = Math.min(frameAt(frames), left.length, right.length)
  if (end <= Math.max(0, frameAt(0))) return
  const mix = { left, right, end, frameAt, fps, duck }
  const tracks = new Map(), groups = new Map()
  function queue(name, voice) {
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push(voice)
  }
  for (const track of take.tracks) {
    const { id, model, samples } = track
    tracks.set(id, track)
    if (!samples.some(([f,,, speed, level]) => f < frames && speed > .05 && level > 0 && frameAt(f) < end)) continue
    const cycle = hornClass(model) === 'cycle', metro = model.startsWith('metro-'), idle = !cycle && !metro && !silentAtRest.has(model)
    const cruise = cycle ? 8 : metro ? 31 : model.startsWith('boat-') ? (idle ? 9 : 4) : 22
    queue(`drive-${model}`, { id, samples, first:0, at:frameAt(0), gain:gain * (cycle ? .19 : .34), cruise, idle })
  }
  for (const cue of take.horns) {
    const track = tracks.get(cue.id), at = Math.round((start + cue.at) * RATE)
    if (!track || !cue.gain || cue.at < 0 || at >= end) continue
    const { samples, model } = track, first = locate(samples, at, frameAt)
    if (!samples[first] || frameAt(samples[first][0]) > at) continue
    queue(`horn-${hornClass(model)}`, { samples, first, at, horn:true, gain:gain * cue.gain * .6 })
  }
  // One decode and one loop preparation per distinct clip, even in heavy traffic.
  for (const [name, voices] of groups) {
    const source = readClip(name)
    const pcm = voices[0].horn ? source : loop(source)
    for (const voice of voices) play(mix, voice, pcm)
  }
}
