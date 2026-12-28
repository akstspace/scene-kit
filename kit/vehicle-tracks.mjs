// Shared by the director and the dry run. Positions are metres, time is
// shot-relative. Audio never advances the simulation or consumes its RNG.
export function vehicleGain(value, label = 'vehicleSound') {
  if (value === undefined || value === false) return 0
  if (value === true) return 1
  if (Number.isFinite(value) && value >= 0 && value <= 1) return value
  throw new RangeError(`${label} must be a boolean or a gain from 0 to 1`)
}

export function vehicleSettings(film, shot = {}) {
  const { vehicleSound = film.vehicleSound, trafficHorns = film.trafficHorns } = shot
  const gain = vehicleGain(vehicleSound)
  const horns = vehicleGain(trafficHorns === undefined ? true : trafficHorns, 'trafficHorns')
  return { gain, autoHorns: gain ? horns : 0 }
}

export function listenTo(stage, subject) {
  if (subject !== undefined && !stage.things.includes(subject) && (subject?.actor
    ? stage.actors.get(subject.name) !== subject
    : ![subject?.x, subject?.y, subject?.z].every(Number.isFinite))) {
    throw new TypeError('listenTo needs an actor, a placed object or a world point {x,y,z}')
  }
  stage.audioListener = subject
}

export function listener(stage) {
  const q = stage.audioListener ?? stage.cam
  let y = q.middle ?? q.y
  if (q.actor) {
    const base = (q.ground ?? 0) + (q.up ?? 0) + (q.seat?.thing.up ?? 0)
    const height = (q.bodyHeight ?? 1.7) * (q.tall ?? 1)
    y = base + (q.seat ? q.seat.q[3] * q.seat.thing.scale + height * .44 : height * .93)
  }
  if (![q.x, y, q.z].every(Number.isFinite)) throw new Error('Invalid vehicle audio listener')
  return { x:q.x, y, z:q.z }
}

export function cueHorn(stage, vehicle, options = {}) {
  if (!stage.live) return false
  if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('Expected horn options')
  const { key = 'horn', gain = 1, at = stage.speechTime ?? 0 } = options
  const index = stage.things.indexOf(vehicle)
  if (index < 0 || !['vehicle', 'boat'].includes(stage.library.get(vehicle.id)?.kind)) {
    throw new TypeError('horn needs a vehicle or boat from S.put')
  }
  if (typeof key !== 'string' || !key.trim() || !Number.isFinite(gain) || gain < 0 || gain > 1 ||
      !Number.isFinite(at) || at < 0) throw new RangeError('Invalid horn key, gain or time')
  if (!gain) return false
  const cues = stage.hornCues ??= new Map(), id = `p${index}`
  const tag = `${id}:${key}`
  if (cues.has(tag)) return false
  if (cues.size >= 4096) throw new RangeError('Too many horn cues in one shot')
  cues.set(tag, { id, at, gain })
  return true
}

const pedal = id => id.startsWith('bike-') || id === 'rickshaw-in'

// Test for a vehicle in the lane ahead, not simply two nearby vehicles on
// opposite sides of the street. Distances include both vehicles' bumpers.
function blocked(car, road, speed) {
  const sn = Math.sin(car.heading), cs = Math.cos(car.heading)
  return road.some(other => {
    if (car === other || Math.abs(car.y - other.y) > 2.5) return false
    const dx = other.x - car.x, dz = other.z - car.z, along = dx*sn - dz*cs
    const gap = along - .5 * (car.length + other.length)
    return along > 0 && gap < 6 + .6*speed && Math.abs(dx*cs + dz*sn) < 1.65 &&
      (other.speed < 1.4 || other.speed + 1 < speed || Math.cos(car.heading-other.heading) < .5)
  })
}

/** Record one lightweight spatial sample per nearby source per live frame,
 * after all script, physics and street updates. Even off-screen cars count. */
export function vehicleRecorder(stage, autoHorns = vehicleSettings(stage.film, stage.shot).autoHorns) {
  autoHorns = vehicleGain(autoHorns, 'trafficHorns')
  const tracks = new Map(), horns = [], states = new Map()
  let nextHorn = 0
  function record(frame, world) {
    const { cam, fps } = stage, now = frame / fps, ear = listener(stage)
    const yaw = Math.atan2(cam.tx - cam.x, cam.z - cam.tz), sn = Math.sin(yaw), cs = Math.cos(yaw)
    if (!Number.isFinite(yaw)) throw new Error('Invalid vehicle audio camera')
    const nearby = [], road = []
    function add(id, model, item, y, speed, gain, length, traffic = false) {
      if (!gain || ![item.x, y, item.z, speed].every(Number.isFinite)) return
      const dx = item.x-ear.x, dz = item.z-ear.z, distance = Math.hypot(dx, y-ear.y, dz)
      if (distance >= 120) return
      const pan = (dx*cs + dz*sn) / Math.max(distance, 1)
      const source = { id, model, x:item.x, y, z:item.z, heading:item.heading, speed:Math.min(70, Math.abs(speed)),
        gain, distance, pan, length, traffic, driven:traffic || item.driver || item.rolling }
      nearby.push(source)
      if (!model.startsWith('boat-') && !model.startsWith('metro-') && !pedal(model)) road.push(source)
    }
    stage.things.forEach((q, i) => {
      if (!q.show || q.held || q.group?.visible === false || !['vehicle','boat'].includes(stage.library.get(q.id)?.kind)) return
      const gain = q.vehicleSound === undefined ? 1 : vehicleGain(q.vehicleSound)
      add(`p${i}`, q.id, q, q.y + Math.min(.9,q.size[1]*.4), q.v, gain, q.size[2])
    })
    for (const a of stage.actors.values()) if (a.show && a.ride) add(`a:${a.name}`, 'bike-road', a, a.p.y+.4, a.v, 1, 1.8)
    if (!stage.film.studio) {
      // Sample the length of the train so its rear still passes after the cab.
      // Attenuate through the cover and crossfade on the approach to a portal.
      for (const q of world.world?.metro?.cars ?? []) {
        const depth = Math.max(0, Math.min(1, (-q.y - 1) / 5))
        const separation = Math.abs(depth - Math.max(0, Math.min(1, (-ear.y - 1) / 4)))
        const level = .78 * (1 - .97 * separation)
        add(`m:${q.id}:open`, 'metro-open', q, q.y+.6, q.speed, level * (1-depth), 17, true)
        add(`m:${q.id}:tube`, 'metro-tunnel', q, q.y+.6, q.speed, level * depth, 17, true)
      }
      if (world.traffic.group.visible) world.traffic.cars.forEach((c, i) => {
        if (c.on) add(`c${i}:${c.seed}`, c.id, c, c.y+.65, c.speed, .82, c.long, true)
      })
      for (const r of world.crowd.walkers.riders) if (r.on && r.fade > .5) {
        add(`r${r.id}:${r.life}`, 'bike-road', r, r.y+.4, r.speed, .7*r.fade, 1.8)
      }
    }
    // Keep work bounded in dense scenes. Scripted objects have priority.
    nearby.sort((a,b) => Number(a.traffic)-Number(b.traffic) || a.distance-b.distance)
    const active = nearby.slice(0,32)
    for (const q of active) {
      let track = tracks.get(q.id)
      if (!track) {
        track = { id:q.id, model:q.model, samples:[] }; tracks.set(q.id,track)
      }
      track.samples.push([frame, q.distance, q.pan, q.speed, q.gain])
    }
    if (!autoHorns) return
    for (const c of active.filter(q => road.includes(q)).sort((a,b) => a.distance-b.distance)) {
      let state = states.get(c.id)
      if (!state || state.frame !== frame-1) state = { speed:c.speed, next:state?.next ?? 0, warned:false }
      // A parked prop can obstruct a lane, but only an occupied or moving
      // vehicle can respond. Remember the driver when the queue stops.
      state.driven ||= c.driven || c.speed > .5
      const obstruction = state.driven && blocked(c, road, Math.max(c.speed,state.speed))
      const hardBrake = obstruction && state.speed > 3 && (state.speed-c.speed)*fps > 4.5
      state.since = obstruction && c.speed < 1 ? state.since ?? frame : undefined
      if (!obstruction || c.speed > 2) state.warned = false
      // One response per queue, with both a driver and a street cooldown.
      const waiting = state.since !== undefined && frame - state.since >= 2.5 * fps
      if ((hardBrake || (waiting && !state.warned)) && c.distance < 70 &&
          now >= nextHorn && now >= state.next && horns.length < 512) {
        horns.push({ id:c.id, at:now, gain:autoHorns * (hardBrake ? .88 : .62), auto:true })
        state.next = now + 9; nextHorn = now + 3.5; state.warned = true
      }
      state.speed = c.speed; state.frame = frame; states.set(c.id,state)
    }
  }
  function finish() {
    // A placement may be hidden or muted for just the frame of the cue.
    // Only horns with a position at onset can take priority over traffic.
    const manual = [...(stage.hornCues?.values() ?? [])].filter(c =>
      tracks.get(c.id)?.samples.some(([frame]) => frame / stage.fps <= c.at && c.at < (frame + 1) / stage.fps))
    const automatic = horns.filter(h => !manual.some(m => Math.abs(m.at-h.at) < 1.2))
    return { tracks:[...tracks.values()], horns:[...manual, ...automatic] }
  }
  return { record, finish }
}
