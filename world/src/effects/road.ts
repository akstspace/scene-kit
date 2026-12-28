import * as THREE from 'three'
import { FX, type Hub, type V3 } from '../meshes/vehicles/form'

const { smoothstep, clamp } = THREE.MathUtils
const FRONT = 4, REAR = 2, RAIL = 2, MAX = FRONT + REAR + RAIL
export const TRACKS = 16

// Measure once per model. The projected light must start outside the lens,
// even on wrap-around lamps and on the coarse, flat stand-ins down the road.
function measure(g: THREE.BufferGeometry) {
  const { position: p, surf, color } = g.attributes
  const wheels = ((g.userData.hubs ?? []) as Hub[]).map(h => h.centre)
  const front = new THREE.Box3(), rear = new THREE.Box3(), point = new THREE.Vector3()
  let projector = false, warm = false
  if (surf && color) for (let i = 0; i < p.count; i++) {
    const fx = surf.getX(i)
    if (fx !== FX.projector && fx !== FX.flute && fx !== FX.lens && fx !== FX.led) continue
    point.set(Math.abs(p.getX(i)), p.getY(i), p.getZ(i))
    if (point.y < .22 || point.y > 1.65) continue
    if (point.z > .25 && color.getX(i) > 7 * color.getY(i) && color.getZ(i) > .42 * color.getY(i)) {
      if (point.x > .15 || rear.isEmpty() || rear.max.x < .15) {
        if (point.x > .15 && rear.max.x < .15) rear.makeEmpty()
        rear.expandByPoint(point)
      }
    } else if (point.z < -.25 && (fx === FX.projector || color.getZ(i) > .6 * color.getX(i))) {
      if (fx === FX.projector && !projector) { front.makeEmpty(); projector = true }
      if (!projector || fx === FX.projector) front.expandByPoint(point)
      if (fx === FX.flute) warm = true
    }
  }
  function centre(box: THREE.Box3, sign: number): V3[] {
    if (box.isEmpty()) return []
    const { x, y } = box.getCenter(point), z = (sign < 0 ? box.min.z : box.max.z) + sign * .052
    return x < .135 ? [[0, y, z]] : [[-x, y, z], [x, y, z]]
  }
  return { wheels, front: centre(front, -1), rear: centre(rear, 1), warm }
}
const mounts = new WeakMap<THREE.BufferGeometry, ReturnType<typeof measure>>()
export function roadRig(g: THREE.BufferGeometry, count: number) {
  let model = mounts.get(g)
  if (!model) mounts.set(g, model = measure(g))
  return { ...model, speed: new Float32Array(count) }
}

export interface Contact {
  x: number; y: number; z: number; dx: number; dz: number; side: number; speed: number; water: number; seed: number; width: number
}

// Shared by the rain and the volume. Three sets its comparison textures
// during the shadow pass. Update the bindings after the main scene draw.
export const roadAir = {
  uCarN: { value: 0 }, uShadowN: { value: 0 },
  uCarPos: { value: Array.from({length:MAX}, () => new THREE.Vector4()) },
  uCarDir: { value: Array.from({length:MAX}, () => new THREE.Vector4()) },
  uCarCol: { value: Array.from({length:MAX}, () => new THREE.Color()) },
  uCarMatrix: { value: Array.from({length:FRONT}, () => new THREE.Matrix4()) },
  uCarShadow: { value: Array<THREE.DepthTexture | null>(FRONT).fill(null) },
}
export const tracks = {
  uTrackN: { value: 0 },
  uTrack: { value: Array.from({length:TRACKS}, () => new THREE.Vector4()) },
  uTread: { value: Array.from({length:TRACKS}, () => new THREE.Vector4()) },
}

const light = (tail: boolean) => {
  const lamp = new THREE.SpotLight(0xffffff, 0, tail ? 9 : 36, tail ? 1.04 : .64, 1, 1.5)
  lamp.name = tail ? 'Tail lamp' : 'Dipped headlight'
  lamp.shadow.mapSize.setScalar(384)
  lamp.shadow.camera.near = .09
  lamp.shadow.camera.layers.enable(30)
  lamp.shadow.bias = -.00012; lamp.shadow.normalBias = .008
  lamp.shadow.radius = 1.3
  lamp.add(lamp.target)
  return lamp
}

interface Car {
  frame: THREE.Matrix4; rig: ReturnType<typeof roadRig>; seed: number; speed: number; steer: number
  distance: number; priority: number; rear: number
}

/** Use the live instance rows for automatic traffic and the director's rig,
 * including scaled props and physics. Nothing here depends on the last draw. */
export class RoadEffects {
  readonly group = new THREE.Group()
  readonly lamps = Array.from({length:FRONT + REAR}, (_, i) => light(i >= FRONT))
  readonly contacts: Contact[] = []
  private readonly frame = new THREE.Matrix4()
  private readonly at = new THREE.Vector3()
  private readonly axis = new THREE.Vector3()
  private readonly eye = new THREE.Vector3()
  private readonly cars: Car[] = []
  constructor() { this.group.visible = false; this.group.add(...this.lamps) }

  update(scene: THREE.Scene, camera: THREE.Camera, night: number, wetness: number, ground: (x:number,z:number)=>number,
    shadows = FRONT, enabled = true, rail: readonly THREE.SpotLight[] = []) {
    const cars = this.cars, contacts = this.contacts, { eye, frame, at, axis } = this
    const low = Math.max(night, .38 * wetness)
    cars.length = contacts.length = 0
    camera.getWorldPosition(eye)
    if (enabled) scene.traverseVisible(o => {
      const m = o as THREE.InstancedMesh
      if (!m.isInstancedMesh || !camera.layers.test(m.layers)) return
      const rig = m.geometry.userData.road as Car['rig'] | undefined
      if (!rig || !m.geometry.attributes.drive || !(m.material as THREE.Material).visible) return
      m.updateWorldMatrix(true, false)
      const { drive } = m.geometry.attributes
      for (let i = 0; i < m.count; i++) {
        const brake = drive.getY(i)
        if (brake < 0) continue
        m.getMatrixAt(i, frame); frame.premultiply(m.matrixWorld)
        const distance = at.setFromMatrixPosition(frame).distanceTo(eye)
        if (distance > 65) continue
        // Prioritise a beam crossing the foreground, including one originating
        // behind the camera. Keep the pair together during selection.
        const facing = axis.set(0,0,-1).transformDirection(frame).dot(at.subVectors(eye, at).normalize())
        const priority = distance * (1.37 - .64 * facing)
        const rear = (low * 1.28 + 4.2 * brake) * (1 - smoothstep(distance, 21, 33)) * (1 - smoothstep(facing, .25, .92))
        cars.push({frame:frame.clone(), rig, distance, priority, rear, speed:rig.speed[i], seed:drive.getZ(i), steer:drive.getW(i)})
      }
    })
    const heads = low ? this.select(cars, false, low) : 0
    const tails = this.select(cars, true, low)
    cars.sort((a,b) => a.distance - b.distance || a.seed - b.seed)
    for (const car of cars) {
      const { rig, frame, distance } = car
      if (wetness <= .12 || contacts.length >= TRACKS || distance >= 30) continue
      const scale = axis.setFromMatrixColumn(frame, 2).length(), speed = Math.abs(car.speed) * scale
      const water = smoothstep(wetness,.12,.87) * smoothstep(speed,.7,7) * (1 - smoothstep(distance,16,30))
      if (!water || speed > 85) continue
      for (const [j, [x, r, z]] of rig.wheels.entries()) {
        if (contacts.length >= TRACKS) break
        at.set(x, r, z).applyMatrix4(frame)
        const y = ground(at.x, at.z)
        if (Math.abs(at.y - r * scale - y) > .065 * scale || r <= 0) continue
        const turn = z < 0 ? car.steer : 0
        axis.set(Math.sin(turn),0,-Math.cos(turn)).transformDirection(frame).multiplyScalar(Math.sign(car.speed))
        const side = Math.sign(x) * Math.sign(car.speed), width = clamp(r * (side ? .34 : .18) * scale,.025,.19)
        contacts.push({x:at.x,y,z:at.z,dx:axis.x,dz:axis.z,side,speed,water,width,seed:Math.round(car.seed * 1e7) + 99991 * j})
      }
    }
    tracks.uTrackN.value = contacts.length
    contacts.forEach((c,i) => {
      tracks.uTrack.value[i].set(c.x,c.z,c.dx,c.dz)
      tracks.uTread.value[i].set(c.width,Math.min(7,c.speed*.65),c.water,c.y)
    })
    const n = Math.min(shadows, heads)
    this.lamps.forEach((lamp,i) => {
      lamp.visible = i < heads || i >= FRONT && i < FRONT + tails
      lamp.castShadow = i < n
    })
    this.group.visible = heads + tails > 0
    roadAir.uShadowN.value = n
    let slot = 0
    for (const l of this.lamps) if (l.visible) {
      roadAir.uCarPos.value[slot].set(...l.position.toArray(), l.distance)
      roadAir.uCarDir.value[slot].set(...l.target.position.toArray(), Math.cos(l.angle))
      roadAir.uCarCol.value[slot++].copy(l.color).multiplyScalar(l.intensity)
    }
    for (const l of rail.slice(0,RAIL)) if (l.visible) {
      l.getWorldPosition(at)
      l.target.getWorldPosition(axis).sub(at).normalize()
      roadAir.uCarPos.value[slot].set(at.x,at.y,at.z,l.distance)
      roadAir.uCarDir.value[slot].set(axis.x,axis.y,axis.z,Math.cos(l.angle))
      roadAir.uCarCol.value[slot++].copy(l.color).multiplyScalar(l.intensity)
    }
    roadAir.uCarN.value = slot
  }
  // Fade a bank before another vehicle takes its place. Compare with the
  // first excluded candidate in the current pose, so even sparse cuts have
  // the same transition. Never split the two sides of a single vehicle.
  private select(cars: Car[], tail: boolean, low: number) {
    const key = tail ? 'rear' : 'front', limit = tail ? REAR : FRONT
    const rank = (c: Car) => tail ? c.distance / Math.max(.001, c.rear) : c.priority
    const list = cars.filter(c => c.rig[key].length && (!tail || c.rear > .001))
    list.sort((a,b) => rank(a) - rank(b) || a.seed - b.seed)
    let slots = 0, end = 0
    while (end < list.length && slots + list[end].rig[key].length <= limit) slots += list[end++].rig[key].length
    const cutoff = end < list.length ? rank(list[end]) : Infinity
    let n = 0
    for (let i=0; i<end; i++) {
      const car = list[i], mounts = car.rig[key]
      const fade = smoothstep(cutoff - rank(car), 0, Math.max(1.5, rank(car)*.18))
      const power = tail ? car.rear : low * (1 - smoothstep(car.distance,39,65)) * (mounts.length === 1 ? 11 : 15)
      for (const p of mounts) this.aim((tail ? FRONT : 0) + n++, car, p, power * fade, tail ? 0xff2212 : car.rig.warm ? 0xffe6bc : 0xe7f2ff)
    }
    return n
  }
  private aim(i: number, car: Car, p: V3, power: number, colour: number) {
    const l = this.lamps[i], tail = i >= FRONT
    l.position.fromArray(p).applyMatrix4(car.frame)
    l.target.position.set(Math.sign(p[0]) * .026, tail ? -.19 : -.105, tail ? 1 : -1).transformDirection(car.frame)
    l.intensity = power; l.color.set(colour)
  }
  bindShadows() {
    for (let i = 0; i < FRONT; i++) {
      const shadow = this.lamps[i].shadow
      roadAir.uCarMatrix.value[i].copy(shadow.matrix)
      roadAir.uCarShadow.value[i] = i < roadAir.uShadowN.value ? shadow.map?.depthTexture ?? null : null
    }
  }
}

export const CAR_LIGHT = /* glsl */ `
  uniform int uCarN, uShadowN;
  uniform vec4 uCarPos[${MAX}], uCarDir[${MAX}];
  uniform vec3 uCarCol[${MAX}];
  uniform mat4 uCarMatrix[${FRONT}];
  uniform highp sampler2DShadow uCarShadow[${FRONT}];
  float carVisibility(int i, vec3 world) {
    if (i >= uShadowN) return 1.;
    vec4 clip = uCarMatrix[i] * vec4(world,1.);
    if (clip.w < .09) return 1.;
    vec3 uv = clip.xyz / clip.w;
    uv.z -= .00012;
    ${Array.from({length: FRONT}, (_,i) => `if (i == ${i}) return texture(uCarShadow[${i}],uv);`).join('\n    ')}
    return 1.;
  }
  // Match Three's penumbra, distance decay and squared range window. The finite radius
  // accounts for the extent of the lens when a drop is beside the bulb.
  float carLight(int i, vec3 delta, float r2) {
    float reach = uCarPos[i].w;
    if (r2 >= reach * reach) return 0.;
    float cosine = dot(delta,uCarDir[i].xyz) * inversesqrt(max(r2,.00001));
    float cone = smoothstep(uCarDir[i].w,1.,cosine);
    if (cone <= 0.) return 0.;
    float q = r2 / (reach * reach), fade = 1. - q * q;
    return carVisibility(i,delta + uCarPos[i].xyz) * cone * fade * fade / pow(.07 + r2,.75);
  }`
