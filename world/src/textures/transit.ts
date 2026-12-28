import * as THREE from 'three'
import { TRANSIT_PROFILES, type TransitProfile, type TransitSpec } from './transit-specs'

/** Runtime bake of one regional transit surface: packed albedo, relief
 * (tangent normal XY, height, roughness) and masks (wear, moisture retention,
 * runoff, metalness), all without baked lighting. Distances are millimetres
 * inside the sampler; pixel rows run down. */
export interface TransitMaps { albedo: THREE.DataTexture; relief: THREE.DataTexture; masks: THREE.DataTexture; repeat: [number, number]; size: [number, number] }

const { floor, abs, min, max, round, sqrt, sin, cos, PI, imul } = Math
const tau = 2 * PI
const mod = (x: number, y: number) => x - y * floor(x / y)
const sat = (x: number) => min(1, max(0, x))
const smooth = (t: number) => (t = sat(t), t * t * (3 - 2 * t))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const wave = (x: number, period: number) => .5 + .5 * cos(tau * x / period)
const distance = (x: number, w: number) => abs(mod(x + w * .5, w) - w * .5)
function hash(x: number, y: number, s: number) {
  let n = imul(x, 374761393) ^ imul(y, 668265263) ^ imul(s, 1442695041)
  n = imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
function noise(x: number, y: number, n: number, m: number, s: number) {
  const a = floor(x), b = floor(y), f = smooth(x - a), g = smooth(y - b)
  const i = mod(a, n), j = mod(b, m), k = (i + 1) % n, l = (j + 1) % m
  return mix(mix(hash(i, j, s), hash(k, j, s), f), mix(hash(i, l, s), hash(k, l, s), f), g)
}
function shard(x: number, y: number, n: number, m: number, s: number) {
  const a = floor(x), b = floor(y)
  let d = 9, next = 9, tone = 0, slope = 0
  for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) {
    const u = mod(i, n), v = mod(j, m)
    const X = x - i - .16 - .68 * hash(u, v, s), Y = y - j - .16 - .68 * hash(u, v, s + 1)
    const k = X * X + Y * Y
    if (k < d) { next = d; d = k; tone = hash(u, v, s + 2); slope = (tone - .5) * X + (hash(u, v, s + 3) - .5) * Y }
    else next = min(next, k)
  }
  return [sqrt(next) - sqrt(d), tone, slope]
}

interface Sample { color: [number, number, number]; z: number; rough: number; wear: number; wet: number; flow: number; metallic: number }

function sampler(id: string, spec: TransitSpec, profile: TransitProfile, seed: number) {
  const L = spec.layout, F = spec.finish, G = spec.grainMM, A = spec.reliefMM, B = spec.bevelMM, J = spec.jointMM, stud = spec.studMM
  const [W, H] = spec.repeatM.map((v) => v * 1000), [w, h] = spec.moduleM.map((v) => v * 1000)
  const rgb = spec.srgb.slice(1).match(/../g)!.map((v) => parseInt(v, 16))
  const climate = profile.climate
  const facade = ['concrete', 'tunnel', 'plinth', 'steel-painted', 'steel-galvanized'].includes(id)
  const metal = id.startsWith('steel-'), ground = ['platform', 'carriageway', 'pavement'].includes(id)
  const field = (sx: number, sy: number, s: number) => {
    const n = max(1, round(W / sx)), m = max(1, round(H / sy))
    return (u: number, v: number) => noise(u * n, v * m, n, m, seed + s)
  }
  const cloud = field(260, 220, 8), irregular = field(36, 32, 11), grain = field(G, G, 15)
  const sand = field(1.7, 1.7, 5), streak = field(23, 450, 20), drag = field(4, 95, 27)
  const n = max(1, round(W / G)), m = max(1, round(H / G))
  return (u: number, v: number): Sample => {
    const X = u * W, Y = v * H
    const broad = cloud(u, v) - .5, mid = irregular(u, v) - .5, fine = sand(u, v) - .5, g = grain(u, v) - .5
    let x = X, y = Y, sw = w, sh = h
    if (L === 'bond') x += floor(y / h) % 2 * w * .5
    if (L === 'segments') y += floor(x / w) % 2 * h * .5
    if (L === 'basket' && (floor(X / w) + floor(Y / w)) % 2) { sw = h; sh = w }
    if (L === 'dogbone') x += w * .08 * (smooth((distance(Y, h) / h - .17) * 12) - .5)
    const dx = distance(x, sw), dy = distance(y, sh)
    const tile = hash(mod(floor(x / sw), round(W / sw)), mod(floor(y / sh), round(H / sh)), seed) - .5
    let d = min(dx, dy), feature = 0, detail = 0, ring = 0, z = 0, lift = 0, paint = 0
    let rough = spec.roughness, metallic = F === 'zinc' ? .83 : 0
    if (['seam', 'reveal', 'end'].includes(L)) d = dx
    if (L === 'repair') {
      const patch = max(abs(X - W * .57) - W * .17, abs(Y - H * .52) - H * .28) + mid * 28
      d = min(dx, abs(patch)); if (patch < 0) { lift -= 13; rough -= .06 }
    }
    if (['stones', 'spring', 'clamp'].includes(L)) d = 1e4
    if (L === 'cross') d = min(d, abs(dx - w * .5) + 1, abs(dy - h * .5) + 1)
    if (spec.edge === 'broken') d += B * (mid * .7 + g * .36 + fine * .13)
    const gap = smooth((J * .5 + .65 - d) / 1.3)
    const t = sat((d - J * .5) / B)
    const rim = spec.edge === 'round' ? 1 - sqrt(t * (2 - t)) : spec.edge === 'eased' ? 1 - smooth(t) : 1 - t
    z -= rim * min(B * .65, 5) + (metal ? 1 : L === 'segments' ? 9 : 2.1) * gap
    lift += tile * (F === 'fired' ? 38 : 13)
    if (L === 'ties' || L === 'segments') {
      const a = L === 'segments' ? abs(dx - 96) : abs(dx - .22 * w)
      const b = L === 'segments' ? abs(dy - .26 * h) : abs(dy - .23 * h)
      const r = Math.hypot(a, b), radius = L === 'segments' ? 46 : 16
      detail = smooth((radius + 2 - r) / 4)
      ring = smooth((3 - abs(r - radius)) / 3)
      z -= detail * (L === 'segments' ? 10 : 3.5) + ring * 1.4
      lift -= detail * 14 + ring * 19
      if (L === 'segments' && r < 16) { z += 5; metallic = .7; lift -= 38 }
    }
    if (metal) {
      if (L === 'folded') { feature = smooth((14 - dx) / 6); z += feature * 5 }
      else {
        const a = abs(dx - 32), b = distance(Y - h / (L === 'rivets' ? 10 : 6), h / (L === 'rivets' ? 5 : 3))
        const r = L === 'rivets' ? Math.hypot(a, b) : max(a, .5 * a + .866 * b)
        feature = smooth((12 - r) / 2)
        z += feature * (L === 'rivets' ? sqrt(max(0, 1 - r * r / 144)) * 7 : 7)
        ring = smooth((3 - abs(r - 12)) / 3)
        z += smooth((17 - r) / 2) * 1.7
      }
    }
    if (stud) {
      const off = L === 'offset' ? (floor(Y / stud.pitch) % 2 ? .75 : .25) : .5
      const r = Math.hypot(distance(X - stud.pitch * off, stud.pitch), distance(Y - stud.pitch * .5, stud.pitch))
      feature = sat((stud.diameter - 2 * r) / (stud.diameter - stud.top))
      z += stud.height * feature
    }
    const [border, stone, slope] = shard(u * n, v * m, n, m, seed + 80)
    const chip = smooth((border - .09) * 9), tone = stone - .5
    switch (F) {
      case 'marble': case 'fractured':
        if (L === 'stones') {
          const face = smooth((border - J / G) / .19)
          z += A * (face * (.65 + .38 * tone + slope) - .55)
          lift += tone * 48 + (face - 1) * 33
          if (F === 'marble') lift -= smooth(12 * (.23 - abs(v - .5 - .16 * sin(tau * u)))) * 92
          detail = 1 - face
        } else { z += A * (chip * (tone + slope) + .4 * g); lift += chip * tone * 32 }
        break
      case 'terrazzo': case 'flamed': case 'exposed': case 'asphalt': case 'porous': case 'grit':
        z += A * ((chip - .5) * .58 + g * .45 + fine * .26)
        lift += chip * (tone * (F === 'terrazzo' ? 102 : 50) + (F === 'asphalt' ? 12 : 3)) + g * 12
        if (F === 'porous') { z -= 1.25 * (1 - chip); lift -= (1 - chip) * 12 }
        break
      case 'broom': case 'ribbed':
        z += A * (wave(X + mid * (F === 'broom' ? 4 : .35), W / n) - .5) * (F === 'broom' ? .55 : 1) + fine * .24
        lift += g * 9 + fine * 8
        break
      case 'timber':
        z += A * (.6 * (drag(u, v) - .5) + .5 * (wave(X, W / n) ** 14))
        lift += 8 * (drag(u, v) - .5) + 9 * (hash(floor(u * n), 0, seed) - .5)
        break
      case 'form': case 'cast': case 'stucco': case 'fired':
        z += A * (g * .68 + fine * .55)
        detail = max(detail, smooth((g - .31) * 9)); z -= detail * 1.1
        lift += g * 17 - detail * 12
        break
      case 'enamel': z += A * (fine + .3 * g); lift += 3 * mid; break
      case 'zinc': z += A * (fine + slope); lift += tone * 23 + slope * 37; rough += tone * .09; break
      case 'honed': case 'cleft':
        z += A * (mid * .5 + g + .25 * fine)
        lift += 13 * mid + 6 * g + 8 * sin(tau * (v * 5 + mid * .32 + broad))
        break
      case 'ceramic': z += A * g; lift += 3 * g; break
      case 'oxide': {
        const a = abs(X - W * .5), b = abs(Y - H * .5)
        const pad = smooth((min(88 - a, 95 - b) + 1) / 2), shoulder = smooth((min(29 - abs(a - 112), 65 - b) + 2) / 4)
        const spring = abs(Math.hypot(a - 104, b * .8) - 27)
        const hex = max(abs(a - 114), abs(a - 114) * .5 + b * .866)
        feature = L === 'spring' ? smooth((10 - spring) / 3) : smooth((21 - hex) / 2)
        const clamp = L === 'clamp' ? smooth((min(37 - abs(a - 99), 37 - b) + 2) / 4) : 0
        z += pad * 3 + shoulder * 6 + clamp * 4 + feature * (L === 'spring' ? sqrt(max(0, 100 - spring * spring)) : 8) + A * g
        metallic = .74 * max(feature, shoulder, clamp)
        lift -= pad * 97 + shoulder * 50 + clamp * 18 + feature * 11; paint = max(feature, clamp)
        rough = mix(rough, .55, metallic)
        break
      }
      default: throw Error('unknown finish ' + F)
    }
    if (id === 'kerb') {
      const a = sat(Y / B)
      z -= (spec.edge === 'round' ? 1 - sqrt(a * (2 - a)) : 1 - a) * min(B, 22)
      feature = 1 - smooth(Y / (B + 9))
    }
    const joint = max(gap, detail, ring), near = smooth(1 - d / (B + 12))
    const path = profile.wear === 'edge' ? wave(Y, H) ** 6 : profile.wear === 'queue' ? wave(Y - H * .22, H * .5) ** 8 : wave(Y - H * .5, H) ** 3
    let contact = ground ? path : near * .63 + feature * .85 + ring * .55
    if (id === 'carriageway') contact = wave(X - W * .25, W * .5) ** 9
    if (id === 'track-bed') contact = wave(X, W * .5) ** 8
    if (id === 'plinth') contact = v ** 5 + near * .35
    const wear = sat((.16 + .72 * contact + .28 * near + .17 * mid + .23 * fine) * climate.abrasion * 1.36)
    const splash = id === 'plinth' ? smooth(1 - (H - Y) / (1000 * climate.splashM) + mid * .36) : 0
    const gutter = smooth(1 - distance(Y - H * .85, H) / min(90, H * .13))
    const trap = profile.drainage === 'joint' ? near : profile.drainage === 'channel' ? gutter :
      profile.drainage === 'slot' ? gutter * wave(X, W / 3) ** 8 : wave(Y - H * .8, H) ** 4
    if (ground && ['slot', 'channel'].includes(profile.drainage)) {
      z -= trap * 3.8
      if (profile.drainage === 'slot') {
        const slot = smooth((trap - .42) * 7) * smooth((wave(X, W / round(W / 20)) - .49) * 7)
        z -= slot * 5; lift -= slot * 43
      }
    }
    const flow = facade ? sat((streak(u, v) - .43) * 2.5 + .35 * near + .28 * joint + .53 * splash) : sat(trap * .87 + .32 * joint + .16 * mid)
    const wet = sat((.29 + .31 * spec.uptake + .32 * joint + .51 * flow + .36 * splash + .23 * broad + .17 * mid - .36 * feature) * climate.retention)
    rough = sat(rough + .09 * fine + .075 * g + .08 * gap - .13 * wear + .04 * flow)
    lift += broad * 18 + mid * 12 + fine * 9 + wear * 6 - flow * 12
    if (id === 'plinth') lift += climate.mineralDeposit * 54 * 4 * splash * (1 - splash)
    if (metal) {
      paint = smooth((wear + fine * .4 + mid * .25 - .64) * 6)
      if (F === 'enamel') metallic = paint * .58
      else paint *= .16
    }
    const grout = L === 'bond' && F === 'fired' ? 143 : metal ? 60 : 87
    const color = rgb.map((base, i) => mix(mix(base + lift, [124, 73, 45][i] + fine * 24, paint), grout + fine * 18, gap * .85)) as [number, number, number]
    return { color, z, rough, wear, wet, flow, metallic }
  }
}

const byte = (f: number) => Math.round(255 * sat(f))
function seedOf(text: string) {
  let n = 2166136261
  for (const ch of text) n = Math.imul(n ^ ch.charCodeAt(0), 16777619)
  return n === 0 ? 1 : n
}

/** The explicit recipe for a country code and optional region id. Aliases must
 * already have been resolved to a lender profile by the caller; unknown keys
 * throw instead of falling back. */
export function transitProfile(country: string, region = ''): TransitProfile {
  const key = region ? `${country.toLowerCase()}/${region.toLowerCase()}` : country.toLowerCase()
  const profile = TRANSIT_PROFILES[key]
  if (!profile) throw new Error(`No transit material profile for ${key}`)
  return profile
}

export function bakeTransit(id: string, profile: TransitProfile, key: string, cap = 256, ss = 1): TransitMaps {
  const spec = profile.surfaces[id]
  if (!spec) throw new Error(`No transit surface ${id} in profile ${key}`)
  const [w, h] = spec.repeatM.map((v) => Math.max(8, Math.round(v / Math.max(...spec.repeatM) * cap))) as [number, number]
  const count = w * h
  const color = new Uint8Array(count * 4), relief = new Uint8Array(count * 4), masks = new Uint8Array(count * 4)
  const height = new Float32Array(count)
  const sample = sampler(id, spec, profile, seedOf(`413|${id}|${key}`))
  let lo = Infinity, hi = -Infinity
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    let r = 0, g = 0, b = 0, z = 0, a = 0, d = 0, e = 0, f = 0, m = 0
    for (let j = 0; j < ss; j++) for (let k = 0; k < ss; k++) {
      const p = sample((x + (k + .5) / ss) / w, (y + (j + .5) / ss) / h)
      r += p.color[0]; g += p.color[1]; b += p.color[2]; z += p.z; a += p.rough
      d += p.wear; e += p.wet; f += p.flow; m += p.metallic
    }
    const q = 1 / (ss * ss)
    color[4 * i] = byte(r * q / 255); color[4 * i + 1] = byte(g * q / 255); color[4 * i + 2] = byte(b * q / 255); color[4 * i + 3] = 255
    masks[4 * i] = byte(d * q); masks[4 * i + 1] = byte(e * q); masks[4 * i + 2] = byte(f * q); masks[4 * i + 3] = byte(m * q)
    relief[4 * i + 3] = byte(a * q); height[i] = z * q; lo = Math.min(lo, height[i]); hi = Math.max(hi, height[i])
  }
  if (hi <= lo) throw new Error('Flat height ' + id)
  const dx = spec.repeatM[0] * 1000 / w, dy = spec.repeatM[1] * 1000 / h
  const at = (x: number, y: number) => height[mod(y, h) * w + mod(x, w)]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    const sx = (at(x - 1, y) - at(x + 1, y)) / (2 * dx), sy = (at(x, y + 1) - at(x, y - 1)) / (2 * dy)
    const nz = 1 / sqrt(1 + sx * sx + sy * sy), nx = sx * nz, ny = sy * nz
    relief[4 * i] = byte(.5 + .5 * nx); relief[4 * i + 1] = byte(.5 + .5 * ny); relief[4 * i + 2] = byte((height[i] - lo) / (hi - lo))
  }
  const make = (data: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat)
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8
    t.flipY = true; t.needsUpdate = true
    return t
  }
  return { albedo: make(color, true), relief: make(relief, false), masks: make(masks, false), repeat: spec.repeatM, size: [w, h] }
}
