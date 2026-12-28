import * as THREE from 'three'
import { env } from '../world/materials'
import { fx } from './controls'
import { FOG } from './fog'
import { CAR_LIGHT, roadAir, type Contact } from './road'

interface Weather {
  rain: number; snow: number; hail: number
  wind: number; windDirection: number; gusts: number
  windTravel?: number; drift?: number[]
  seed: number; groundY: number
}
export interface Drip { x:number; y:number; z:number; fall:number }

// Radius in metres, then rain, snow and hail paths at full strength. Small
// drops are visible nearby; only a fraction of them resolve across a street.
const BANDS = [
  [4, 3900, 1600, 700],
  [10, 54600, 10200, 3400],
  [23, 112000, 20800, 7600],
]
const LIMIT = 16384, SPRAY_LIMIT = 6144, STRIDE = 10
const { smoothstep, clamp } = THREE.MathUtils

function sample(key: number) {
  let h = Math.imul(key ^ (key >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// Select the periodic copy nearest the view. Its coordinates stay fixed as
// the camera moves. A copy can change only outside the spherical fade.
function nearest(value: number, centre: number, period: number) {
  return value + period * Math.round((centre - value) / period)
}

const VERTEX = /* glsl */ `
  attribute vec4 drop, trail;  // head and optical radius; displacement and opacity
  attribute vec2 appearance;   // rain, snow or hail; variation among drops
  uniform float uHeight, uNight;
  uniform vec2 uLens;
  uniform vec3 uSunCol, uBeamCol[4];
  uniform vec4 uBeamPos[4];
  uniform int uBeamCount;
${CAR_LIGHT}
${FOG}
  varying vec4 vProfile, vLight;

  // Forward transmission through the body of a drop, with a weaker rim
  // reflection when viewed from the source side. Large drops flash over a
  // narrower angular range. Use the same light at both ends of a streak.
  float phase(vec3 toward, vec3 ray, float grain) {
    float mu = clamp(dot(toward,ray),-1.,1.);
    return .135 + .21 * max(0.,-mu) + (1.05 + grain) * pow(max(0.,mu),4. + grain * 12.);
  }

  void main() {
    vec3 ray = drop.xyz - cameraPosition;
    vec3 head = mat3(viewMatrix) * ray, path = mat3(viewMatrix) * trail.xyz;
    // Project the flight direction, including the radial component when
    // looking up or down. Each end still has its own depth for occlusion.
    vec2 motion = path.xy - head.xy * (path.z / head.z);
    float span = length(motion);
    vec2 along = span > .00001 ? motion / span : vec2(0., 1.);
    vec2 across = vec2(along.y, -along.x);
    float kind = appearance.x;
    float pixel = -2. * head.z / (uHeight * projectionMatrix[1][1]);
    float filterWidth = pixel * (kind < .5 ? .84 : kind > 2.5 ? .92 : 1.48);
    float blur = min(12., uLens.y * abs(1. + uLens.x / head.z)) * pixel;
    float sharp = length(vec2(drop.w, filterWidth));
    float radius = length(vec2(sharp, blur));
    float coverage = drop.w / sharp;
    float spread = (sharp / radius) * (sharp + span) / (radius + span);
    vec3 p = head + path * (.5 + .5 * position.y);
    p.xy += (across * position.x + along * position.y) * radius;
    gl_Position = projectionMatrix * vec4(p, 1.);
    float halfSpan = .5 * span / radius;
    vProfile = vec4(position.x, position.y * (1. + halfSpan), halfSpan, kind);

    vec3 sight = normalize(ray);
    float back = max(0., dot(sight, uSunDir));
    vec3 light = mix(vec3(.57, .63, .69), vec3(.009, .013, .021), uNight) + .56 * uHorizon;
    light += uSunCol * (.18 + 1.3 * pow(back, 6.)) * (1. - uNight);
    vec3 local = vec3(0.);
    for (int i = 0; i < uBeamCount; i++) {
      vec3 delta = uBeamPos[i].xyz - drop.xyz;
      float r2 = dot(delta,delta), range = uBeamPos[i].w;
      float q = r2 / (range*range), fade = max(0.,1. - q*q);
      vec3 toward = delta * inversesqrt(.001+r2);
      local += uBeamCol[i] * (phase(toward,sight,appearance.y) * fade * fade / (1.4+r2));
    }
    for (int i = 0; i < uCarN; ++i) {
      vec3 delta = drop.xyz - uCarPos[i].xyz;
      float r2 = dot(delta,delta);
      float power = carLight(i,delta,r2);
      local += uCarCol[i] * power * phase(-delta*inversesqrt(.001+r2),sight,appearance.y);
    }
    // Let specular flashes roll off in HDR. Fine suspended mist scatters
    // broadly, while individual ejected droplets catch a sharp highlight.
    float gain = kind > 3.5 ? .68 : kind > 2.5 ? 2.2 : kind < .5 ? .95 : .31;
    local *= gain * (.27 + 1.7 * appearance.y * appearance.y);
    light += local / (1. + max(max(local.r,local.g),local.b) / 18.);
    light *= .8 + .44 * appearance.y;
    vLight = vec4(applyFog(light, head), trail.w * spread * (kind < .5 ? sqrt(coverage) : coverage));
  }`

const FRAGMENT = /* glsl */ `
  uniform sampler2D tDepth;
  varying vec4 vProfile, vLight;
  void main() {
    if (gl_FragCoord.z > texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r) discard;
    float x = vProfile.x, y = vProfile.y, h = vProfile.z;
    float cap = max(0., abs(y) - h);
    float r2 = x * x + cap * cap;
    float t = .5 + .5 * y / (h + 1.);
    float alpha;
    if (vProfile.w < .5) {
      // Soft shutter ends and a glint along the denser leading edge.
      alpha = exp2(-4.6 * r2) * (1. - .68 * t * t) * (1. - smoothstep(.72, 1., t));
    } else if (vProfile.w < 1.5) {
      // A tumbling flake has a diffuse, slightly uneven silhouette.
      alpha = 1. - smoothstep(.04, .98, r2 + .18 * x * y / (1. + h));
    } else if (vProfile.w > 2.5) {
      alpha = exp2(-5.4 * r2) * (1. - .47 * t);
    } else {
      // Ice retains a compact bright core ahead of its short blur.
      float dy = y + h;
      alpha = (1. - smoothstep(.2, 1., r2)) * (.34 * (1. - t) + .75 * exp2(-dy * dy));
    }
    gl_FragColor = vec4(vLight.rgb, alpha * vLight.a);
  }`

function batch() {
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const paths = new THREE.InstancedInterleavedBuffer(new Float32Array(LIMIT * STRIDE), STRIDE)
  paths.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('drop', new THREE.InterleavedBufferAttribute(paths, 4, 0))
  geometry.setAttribute('trail', new THREE.InterleavedBufferAttribute(paths, 4, 4))
  geometry.setAttribute('appearance', new THREE.InterleavedBufferAttribute(paths, 2, 8))
  const viewport = new THREE.Vector4(), height = { value: 1 }
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...roadAir,
      uHeight: height, tDepth: { value:null }, uLens: { value:null }, uCameraWorld: { value:null },
      uBeamPos: { value:null }, uBeamCol: { value:null }, uBeamCount: { value:0 },
      uFogDensity: fx.uFogDensity, uFogHeight: fx.uFogHeight, uFogBase: fx.uFogBase,
      uStudio: { value:false }, uWeatherTime: env.uTime,
      uSunCol: env.uSunCol, uSunDir: env.uSunDir, uHorizon: env.uHorizon, uNight: env.uNight,
    },
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'precipitation'
  mesh.frustumCulled = false
  mesh.renderOrder = 40
  mesh.onBeforeRender = renderer => { height.value = renderer.getCurrentViewport(viewport).w }
  return { mesh, paths }
}

/** One transparent draw. The caller runs lazy Three construction on the film
 * render-cache stream; sampling itself never consumes the world's RNG. */
export class Precipitation {
  private field?: ReturnType<typeof batch>
  private layer?: THREE.WebGLRenderTarget
  private clear = new THREE.Color()
  private disposed = false

  constructor(private scene: THREE.Scene) {}

  hide() {
    if (this.field) this.field.mesh.visible = false
  }

  /** Premultiplied linear colour after the opaque scene has resolved its MSAA
   * depth. A drop in focus stays sharp even against blurred, fogged scenery. */
  draw(gl: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, depth: THREE.DepthTexture,
    lens: THREE.Vector2, beams: THREE.Vector4[], colours: THREE.Color[], count: number) {
    if (!this.field?.mesh.visible) return null
    const { width, height } = depth.image
    if (!width || !height) return null
    const target = this.layer ??= new THREE.WebGLRenderTarget(width, height, { type:THREE.HalfFloatType, depthBuffer:false })
    target.setSize(width, height)
    const u = this.field.mesh.material.uniforms
    u.tDepth.value = depth; u.uCameraWorld.value = camera.matrixWorld; u.uLens.value = lens
    u.uBeamPos.value = beams; u.uBeamCol.value = colours; u.uBeamCount.value = count
    const alpha = gl.getClearAlpha(), old = gl.getRenderTarget()
    gl.getClearColor(this.clear)
    try {
      gl.setRenderTarget(target)
      gl.setClearColor(0, 0); gl.clear(true, false, false)
      gl.render(this.scene, camera)
    } finally {
      gl.setClearColor(this.clear, alpha)
      gl.setRenderTarget(old)
    }
    return target.texture
  }

  update(camera: THREE.PerspectiveCamera, time: number, state: Weather, contacts: Contact[] = [],
    sheltered?: (x: number, y: number, z: number) => boolean, drips:Drip[] = [], dripRate=0) {
    if (this.disposed) return
    const { rain, snow, hail, wind, windDirection, gusts, seed, groundY } = state
    if (!(rain > 0 || snow > 0 || hail > 0 || contacts.length || (drips.length && dripRate>0)) || !Number.isFinite(time)) return this.hide()
    if (!this.field) {
      this.field = batch()
      this.scene.add(this.field.mesh)
    }
    const { mesh, paths } = this.field, data = paths.array
    camera.updateWorldMatrix(true, false)
    const eye = camera.matrixWorld.elements, m = camera.matrixWorldInverse.elements, p = camera.projectionMatrix.elements
    const bearing = windDirection * Math.PI / 180, east = Math.sin(bearing), south = -Math.cos(bearing)
    const travel = state.windTravel ?? wind * time
    const [alongX,alongZ,eddyX,eddyZ] = state.drift ?? [travel*east,travel*south,travel*east*gusts,travel*south*gusts]
    const near = Math.max(.4, camera.near + .22, .17 * p[5])
    let count = 0
    // Local runoff falls from fixed leak points; it never reinjects exterior rain below a roof.
    if (dripRate>0) for (const q of drips) {
      const key=Math.imul(Math.round(q.x*200), 73291)^Math.imul(Math.round(q.z*200), 19213)
      const depth=-((q.x-eye[12])*m[2]+(q.y-eye[13])*m[6]+(q.z-eye[14])*m[10])
      if (depth<=near || depth>camera.far || count>=128) continue
      const period=(.38+.96*sample(key))/(.23+.77*dripRate), clock=time/period+sample(key+1)
      const age=(clock-Math.floor(clock))*period
      const drop=4.905*age*age
      if (drop>q.fall) continue
      const o=count++*STRIDE
      data[o]=q.x;data[o+1]=q.y-drop;data[o+2]=q.z;data[o+3]=.0021+.0018*sample(key+2)
      data[o+4]=data[o+6]=0
      data[o+5]=Math.min(drop,9.81*age*.013)
      data[o+7]=.6*dripRate;data[o+8]=0;data[o+9]=sample(key+3)
    }
    // Reserve room for falling precipitation even in dense, moving traffic.
    // Stagger ballistic flights at the wheel, in vehicle-relative space.
    // The wheel has advanced speed*age since release; the shutter blur uses
    // the velocity in world space. A cut never has to warm up a particle pool.
    for (const c of contacts) {
      const speed = Math.min(24,c.speed), lift = Math.min(1.4,speed/10)
      const distance = Math.hypot(c.x-eye[12],c.z-eye[14])
      const n = Math.ceil(1170 * (1 - .74 * smoothstep(distance,4,17)) * c.water * (.54 + .46 * lift))
      for (let i=0; i<n && count<SPRAY_LIMIT; i++) {
        const id = Math.imul(i+1,0x85ebca77) ^ seed ^ c.seed
        const mist = i%7 === 0, fine = sample(id+1), spread = sample(id+2)
        // Keep the emission clock independent of speed. Varying the period
        // as a car accelerates would scramble every droplet at late times.
        const life = mist ? .29 + .27 * fine : .096 + .36 * fine * fine
        const cycle = time/life + sample(id), epoch = Math.floor(cycle), t = cycle-epoch, age = life*t
        const key = id ^ Math.imul(epoch,0x27d4eb2d)
        const side = c.side || (spread < .5 ? 1 : -1)
        const out = (.46 + 2.35 * spread * spread) * lift * side
        const back = speed * (.65 + .57 * sample(key+3))
        const along = -.055 - age * back, across = side*c.width*(.62 + sample(key+4)*.68) + out*age
        const x = c.x + along*c.dx - across*c.dz, z = c.z + along*c.dz + across*c.dx
        const y = c.y + .005 + (mist ? age * (.28 + fine * .61) * lift : 4.905 * age * (life-age) * lift)
        const dx = x-eye[12], dy = y-eye[13], dz = z-eye[14], depth = -(dx*m[2]+dy*m[6]+dz*m[10])
        if (depth < near || depth > 32 || Math.abs((dx*m[0]+dy*m[4]+dz*m[8])*p[0]-depth*p[8]) > depth+.4*p[0] ||
            Math.abs((dx*m[1]+dy*m[5]+dz*m[9])*p[5]-depth*p[9]) > depth+.4*p[5]) continue
        const grain = sample(key+5), radius = mist ? .068 + age*.67 : .0009 + .00165*grain
        const opacity = c.water * (mist ? .065 : .91) * smoothstep(t,0,.06) * (1-smoothstep(t,.33,1))
        const shutter = mist ? 0 : Math.min(.005,age), o = count++*STRIDE
        data[o]=x; data[o+1]=y; data[o+2]=z; data[o+3]=radius
        data[o+4] = -shutter*((speed-back)*c.dx - out*c.dz)
        data[o+5] = -shutter*4.905*(life-2*age)*lift
        data[o+6] = -shutter*((speed-back)*c.dz + out*c.dx)
        data[o+7]=opacity; data[o+8]=mist ? 4 : 3; data[o+9]=grain
      }
    }
    for (const band of BANDS) {
      // Bias the volume forward to spend the sample budget inside the lens.
      const r = band[0], width = r * 2
      const cx = eye[12] - .56 * r * m[2], cy = eye[13] - .56 * r * m[6], cz = eye[14] - .56 * r * m[10]
      for (let kind = 0; kind < 3; kind++) {
        const flake = kind === 1, ice = kind === 2
        const amount = clamp(flake ? snow : ice ? hail : rain, 0, 1)
        const n = band[kind + 1] * amount, life = flake ? 5 : 3
        const salt = Math.imul(seed ^ Math.imul(r * 3 + kind, 0xc2b2ae35), 0x9e3779b1)
        // Extend the bottom of the hail volume by the distance a stone
        // would have fallen during a bounce. Keep the top seam out of view.
        const extra = ice ? 6.4 : 0
        for (let i = 0; i < n && count < LIMIT; i++) {
          const id = salt ^ Math.imul(i + 1, 0x85ebca77)
          // Stagger short flights, fading at both ends. Horizontal positions
          // follow integrated wind; the shutter uses its instantaneous speed.
          const cycle = time / life + sample(id)
          const epoch = Math.floor(cycle), age = (cycle - epoch - .5) * life
          const key = id ^ Math.imul(epoch, 0x27d4eb2d)
          const size = sample(key + 1), grain = sample(key + 2)
          const fall = flake ? .53 + size * .82 : ice ? 9 + size * 6 : 5.4 + size * 4.1
          const drag = (flake ? 1.3 : ice ? 1.65 : 2.25) + .65 * grain, cross = (sample(key + 3) - .5) * .32
          const speed = wind * drag, side = speed * gusts * cross
          let vx = speed * east - side * south, vz = speed * south + side * east, vy = -fall
          let x = width * sample(key + 4) + drag * (alongX - cross * eddyZ)
          let z = width * sample(key + 5) + drag * (alongZ + cross * eddyX)
          let y = (width + extra) * sample(key + 6) + age * vy
          const radius = flake ? .003 + .008 * size * size : ice ? .006 + .007 * size : .00055 + .0013 * size * size
          let opacity = flake ? .84 : ice ? .9 : (.095 + .14 * grain) * (.66 + .34 * amount)
          // Seconds of visible trail. Integrate the full shutter for rain;
          // ice and snow retain much stronger, compact highlights.
          let shutter = flake ? .006 : ice ? .005 : 1 / 60
          if (flake) {
            const a = age * (2 + size) + 6.28 * grain, b = 1.37 * a + 3.1 * size
            const sway = Math.cos(b), lift = Math.sin(b), rate = 1.37 * (2 + size)
            x += .16 * Math.sin(a); z += .13 * sway; y += .055 * lift
            vx += .16 * (2 + size) * Math.cos(a); vz -= .13 * rate * lift; vy += .055 * rate * sway
            opacity *= .77 + .23 * Math.cos(a * 2.2)
          }
          y = nearest(y, cy - extra / 2, width + extra)
          if (y < groundY + radius) {
            if (!ice) continue
            const t = (groundY + radius - y) / fall, duration = .17 + .25 * grain
            if (t >= duration) continue
            const kickX = (sample(key + 7) - .5) * 2.4 - .55 * vx, kickZ = (sample(key + 8) - .5) * 2.4 - .55 * vz
            x += kickX * t; z += kickZ * t; y = groundY + radius + 4.905 * t * (duration - t)
            vx += kickX; vz += kickZ; vy = 4.905 * (duration - 2 * t)
            shutter = Math.min(shutter, t)
            opacity *= 1 - smoothstep(t / duration, .78, 1)
          }
          x = nearest(x, cx, width); z = nearest(z, cz, width)
          const d2 = ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r)
          if (d2 >= 1) continue
          // Reject off-camera paths before upload. Leave room for the tip
          // of a streak when its head has already passed the frame edge.
          const dx = x - eye[12], dy = y - eye[13], dz = z - eye[14]
          const depth = -(dx * m[2] + dy * m[6] + dz * m[10])
          if (depth <= near || depth > camera.far + .25 ||
              Math.abs((dx * m[0] + dy * m[4] + dz * m[8]) * p[0] - depth * p[8]) > depth + .25 * p[0] ||
              Math.abs((dx * m[1] + dy * m[5] + dz * m[9]) * p[5] - depth * p[9]) > depth + .25 * p[5]) continue
          opacity *= (1 - smoothstep(d2, .4, 1)) * smoothstep(depth, near, 3 * near)
          if (!flake && !ice) opacity *= .17 + .83 * smoothstep(depth, 1.3, 5)
          opacity *= (1 - smoothstep(Math.abs(age) / life, .37, .5)) * smoothstep(n - i, 0, .04 * band[kind + 1])
           if (opacity < .002 || sheltered?.(x,y,z)) continue
          const o = count++ * STRIDE
          data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = radius
          data[o + 4] = -vx * shutter; data[o + 5] = -vy * shutter; data[o + 6] = -vz * shutter
          data[o + 7] = opacity; data[o + 8] = kind; data[o + 9] = grain
        }
      }
    }
    mesh.geometry.instanceCount = count
    mesh.visible = count > 0
    paths.clearUpdateRanges()
    if (count) {
      paths.addUpdateRange(0, count * STRIDE)
      paths.needsUpdate = true
    }
  }

  dispose() {
    this.disposed = true
    if (!this.field) return
    const { mesh } = this.field
    mesh.removeFromParent()
    mesh.geometry.dispose()
    mesh.material.dispose()
    this.layer?.dispose(); this.layer = undefined
    this.field = undefined
  }
}
