import { COVER, Flesh, ease, flow, ink, type Dab, type Hold, type Paint, type Profile, type Ring, type V3 } from './flesh'
import { B, other } from './skin'

/** Where a leg bends, in side view: hip, first joint, second joint, tip of the foot. `x` is how far it stands from the middle. */
export interface Leg { x: number; at: [y: number, z: number][]; /** 1 bends forward, -1 backward at the first joint */ bend: 1 | -1; /** Fraction of hoof travel absorbed below the hock */ flex?: number }
export interface Rig {
  /** Pivot of every bone that turns, front towards -z */ at: Partial<Record<number, V3>>
  legs: Leg[]
  /** Bill or nose to tail, height of the back, metres */ long: number; high: number
  /** Metres from the root of the wing to its tip, 0 for those that never fly */ span: number
  kind: 'bird' | 'swimmer' | 'beast'
  /** Flexible tail carried upright at a walk, curved alongside the haunches at rest. */
  curlTail?: boolean
}
export interface Made { flesh: Flesh; rig: Rig }

const { feather, bare, vane, mottled } = COVER
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n)

/** Smooth sheet through a coarse net of points. */
export function net(ctrl: V3[][], nu: number, nv: number): V3[][] {
  const line = (p: V3[], n: number) => flow(p.map((q) => [...q, 1, 1] as Ring), n + 1, undefined).map((q) => [q[0], q[1], q[2]] as V3)
  const cols = ctrl[0].map((_, j) => line(ctrl.map((r) => r[j]), nu))
  return steps(nu).map((_, i) => line(cols.map((c) => c[i]), nv))
}
const grow = (k: number, rows: Ring[]) => rows.map((r) => r.map((v, i) => (i < 6 ? v! * k : v)) as unknown as Ring), wide3 = (k: number, rows: V3[][]) => rows.map((r) => r.map(([x, y, z]) => [x * k, y * k, z * k] as V3))
const scaleProfile = (rows: Profile, k: number): Profile => rows.map(([w, y, z, a, b]) => [w * k, y * k, z * k, a * k, b * k])

/** Quills side by side, each overlapping the next one a little: `from` and `to` run along the roots and the tips. */
function quills(f: Flesh, root: [V3, V3], tip: [V3, V3], n: number, w: number, up: V3, bone: number | Hold, paint: (d: Dab, i: number) => void, bend = 0, lift = 0.0012) {
  const m = f.q < 0.5 ? Math.max(1, Math.round(n / 3)) : n, wide = f.q < 0.5 ? (w * n) / m : w
  for (let i = 0; i < m; i++) {
    const t = m > 1 ? i / (m - 1) : 0.5, a = mix(root[0], root[1], t), b = mix(tip[0], tip[1], t), o = lift * i
    if (bone === B.handR) {
      // Stagger the outer flight feathers along an arc. Shorten the
      // leading primary and carry the next two past the edge of the web.
      b[0] += w * (1.13 * Math.sin(Math.PI * t) - .32 * t)
      b[2] += w * (.51 * Math.sin(Math.PI * t) - .35 * t)
    }
    f.blade([a[0] + up[0] * o, a[1] + up[1] * o, a[2] + up[2] * o], [b[0] + up[0] * o, b[1] + up[1] * o, b[2] + up[2] * o], wide, up, bone, (d) => { d.cover = vane; d.size = wide; paint(d, t * (n - 1)) }, bend)
  }
}
const mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

interface Fan { w: number; n: number; taper?: number; paint: (d: Dab, i: number) => void }
/** Overlapping rectrices. The outer feathers sit lower and end sooner than the central pair. */
function tail(f: Flesh, root: V3, tip: V3, { w, n, taper = 0.16, paint }: Fan) {
  const dy = tip[1] - root[1], dz = tip[2] - root[2], length = Math.hypot(dy, dz)
  const width = 3.6 * w / (n - 1), far = f.q < 0.5
  // Follow the camber across the whole fan as well as the bend along each shaft.
  const point = (side: number, t: number, across: number, ridge: number): V3 => {
    const reach = 1 - taper * Math.abs(side) ** 1.65
    const x = side * w * (0.4 + 0.6 * t) + across
    const arch = (dy > dz * 0.6 ? 0.125 : 0.047) * length * Math.sin(Math.PI * t)
    const stack = Math.abs(side) * w * .17 * Math.sin(Math.PI*t)
    const lift = arch + ridge - stack - (0.37 * x * x / w + width * Math.abs(side) * 0.19) * (0.5 + t * 0.5)
    return [x, root[1] + dy * reach * t + dz * lift / length, root[2] + dz * reach * t - dy * lift / length]
  }
  if (far) {
    f.vane([0, 0.56, 1].map(t => [1, 0, -1].map(s => point(s, t, s * width * 0.24, 0))), B.tail, d => {
      d.cover = vane; d.size = 2 * w; paint(d, (1 - d.v) * (n - 1) / 2)
    })
    return
  }
  const stations = [0, 0.2, 0.4, 0.58, 0.75, 0.9, 0.97, 1], breadth = [0.56, 0.83, 1, 1, 0.97, 0.87, 0.67, 0.25]
  for (let i = 0; i < n; i++) {
    const s = 2 * i / (n - 1) - 1
    f.vane(stations.map((t, j) => [1, 0, -1].map(e => point(s, t, e * width * breadth[j] * 0.5, e ? 0 : width * 0.045))),
      B.tail, d => { d.cover = vane; d.size = width; paint(d, i) })
  }
}

/** The third section runs through the cheek. Seat the eye on its upper quadrant at either resolution. */
function birdEye(f: Flesh, [, , cheek]: Profile, r: number, iris: number) {
  const [w, y, z, lowerY, lowerZ] = cheek, h = Math.hypot(y - lowerY, z - lowerZ)
  const out: V3 = [1, (y - lowerY) * 0.24 / h, (z - lowerZ) * 0.24 / h - 0.22]
  f.eye([w * 0.97, lerp(lowerY, y, 0.62), lerp(lowerZ, z, 0.62)], r, out, B.head, iris, true, 0.48)
}

interface Fold { /** Edge along the back, middle and lower edge of the closed wing, from the shoulder to the rump */ ctrl: V3[][]; size: number; paint: Paint; quill: (d: Dab, i: number) => void; tip: V3; tipLow: V3; n?: number; w: number
  /** Bars with a sharp edge across the wing: from, to (0 shoulder, 1 rump), how far down from the back, colour */ bars?: [from: number, to: number, top: number, low: number, color: number, sheen?: number][] }
/** Closed wing: small feathers over big ones over the long quills, each layer lying on the next. */
function folded(f: Flesh, o: Fold) {
  const near = f.q >= 0.5, rows = net(o.ctrl, near ? 11 : 3, near ? 9 : 2), n = rows.length - 1, m = rows[0].length - 1
  if (near) {
    // Long feathers at the back first, then two layers of coverts over them.
    const cut = (from: number, to: number, out: number, notch: number) => rows.slice(from, to + 1).map((r, i, l) => r.map((p, j) => {
      const e = i === l.length - 1 ? notch * Math.abs(Math.sin((j / m) * Math.PI * 4.5)) : 0, q = rows[Math.min(n, from + i + 1)][j], s = out * (1 - (i / (l.length - 1)) * 0.35)
      return [p[0] + s * 0.86 + (q[0] - p[0]) * e, p[1] + s * 0.45 + (q[1] - p[1]) * e, p[2] + (q[2] - p[2]) * e] as V3
    }))
    f.sheet(cut(4, n, 0, 0), B.foldR, (d) => copy(d, o, 0.36 + d.u * 0.64, 2.3))
    f.sheet(cut(1, 7, o.w * 0.09, 0.9), B.foldR, (d) => copy(d, o, 0.1 + d.u * 0.55, 1.5))
    f.sheet(cut(0, 4, o.w * 0.17, 0.9), B.foldR, (d) => copy(d, o, d.u * 0.4, 1))
    for (const [u0, u1, v0, v1, color, sheen] of o.bars ?? []) {
      const at = (u: number, j: number): V3 => { const i = Math.min(n - 1, Math.floor(u * n)), p = mix(rows[i][j], rows[i + 1][j], u * n - i), l = o.w * 0.2; return [p[0] + l * 0.86, p[1] + l * 0.45, p[2]] }, js = steps(m).map((_, j) => j).filter((j) => j / m >= v0 - 0.01 && j / m <= v1 + 0.01)
      f.sheet([u0, u1].map((u) => js.map((j) => at(u + 0.035 * Math.sin((j / m) * 3), j))), B.foldR, (d) => { ink(d, color); d.size = o.size * 1.4; d.sheen = sheen ?? 0; d.rough = 0.6 })
    }
  } else f.sheet(rows, B.foldR, (d) => copy(d, o, d.u, 1.5))
  const a = rows[Math.max(0, n - 3)], e = near ? 4 : 1
  quills(f, [mix(a[m], a[m - 1], 0.2), a[e]], [o.tipLow, o.tip], o.n ?? 6, o.w, [0.8, 0.6, 0], B.foldR, o.quill, 0, o.w * 0.02)
}
function copy(d: Dab, o: Fold, u: number, k: number) {
  const e = { ...d, u, size: o.size * k, cover: feather } as Dab
  o.paint(e)
  d.r = e.r; d.g = e.g; d.b = e.b; d.size = e.size; d.cover = e.cover; d.rough = e.rough; d.sheen = e.sheen
}

interface Open { /** Shoulder, wrist, tip: leading edge */ lead: [V3, V3, V3]; /** Depth of the wing at each of them */ chord: [number, number, number]; paint: Paint; fingers?: number; quill: (d: Dab, i: number) => void }
/** Open wing, for flight. It hangs on two bones that shrink to nothing while the bird is on the ground. */
function open(f: Flesh, o: Open) {
  const near = f.q >= 0.5, [a, b, c] = o.lead, nu = near ? 12 : 4, nv = near ? 5 : 2, wrist = b[0]
  const hold: Hold = (x) => [B.armR, B.handR, ease(wrist * 0.9, wrist * 1.1, x)]
  const rows = steps(nv).map((v) => steps(nu).map((u) => {
    const s = u < 0.5 ? u * 2 : (u - 0.5) * 2, L = u < 0.5 ? mix(a, b, s) : mix(b, c, s), w = u < 0.5 ? lerp(o.chord[0], o.chord[1], s) : lerp(o.chord[1], o.chord[2], s ** 1.4)
    const arch = Math.sin(Math.PI * u), scallop = near ? 0.075 * v ** 3 * (Math.round(u * nu) % 2) : 0
    // Narrow the leading edge behind the outer primaries. Round the end of
    // the web so the quills form the silhouette on both strokes.
    const tip = ease(.78, 1, u), rake = (.29 + 1.45 * (v - .45) ** 2) * tip
    return [L[0] - w * rake, L[1] + (Math.sin(v * Math.PI) * 0.1 - v * u * 0.08) * w, L[2] + (v - scallop - arch * .12 + (.42-v)*.68*tip) * w] as V3
  }))
  f.sheet(rows, hold, (d) => { d.size = o.chord[1] * 0.16; o.paint(d) }, true)
  const n = o.fingers ?? 7, out: V3 = [c[0] - (c[0] - b[0]) * 0.42, c[1], c[2] - (c[2] - b[2]) * 0.4 + o.chord[2] * 0.4], root: V3 = [b[0] + (c[0] - b[0]) * 0.12, b[1], b[2] + o.chord[1] * 0.45]
  quills(f, [root, out], [[b[0] + (c[0] - b[0]) * 0.3, b[1], b[2] + o.chord[1] * 1.12], [c[0] * 1.02, c[1], c[2] + o.chord[2] * 0.6]], n, (o.chord[1] * 1.5) / n, [0, 1, 0], B.handR, o.quill, -0.07, o.chord[1] * 0.003)
}

const leg = (d: Dab, c: number) => { ink(d, c); d.cover = bare; d.size = 0.01; d.rough = 0.55 }
/** Scaly leg with three toes in front and one behind. */
function foot(f: Flesh, x: number, B0: [number, number], D: [number, number], r: number, toe: number, c: number, i: number, web = false) {
  const a = B.legs + i * 3, near = f.q >= 0.5, p: Paint = (d) => leg(d, c)
  f.limb([[x, B0[0], B0[1], r * 1.25, r * 1.4], [x, lerp(B0[0], D[0], 0.5), lerp(B0[1], D[1], 0.5), r * 0.9, r], [x, D[0] + r, D[1], r * 1.1, r * 1.2]], { n: 4, m: near ? 6 : 4, bone: a + 1, paint: p, k: 0 })
  const tips: V3[] = [[-0.62, 0, -0.8], [0, 0, -1], [0.62, 0, -0.8], [0, 0, 0.55]].map(([u, , v]) => [x + u * toe, r * 0.45, D[1] + v * toe] as V3)
  if (near) for (const t of tips) f.limb([[x, D[0] + r * 0.7, D[1], r * 0.75, r * 0.7], [(x + t[0]) / 2, r * 0.75, (D[1] + t[2]) / 2, r * 0.6, r * 0.6], [t[0], t[1], t[2], r * 0.3, r * 0.35]], { n: 4, m: 5, bone: a + 2, paint: p, k: 0, side: Math.abs(t[2] - D[1]) > Math.abs(t[0] - x) ? [1, 0, 0] : [0, 0, 1] })
  else f.sheet([[[x - toe * 0.5, r, D[1]], [x + toe * 0.5, r, D[1]]], [[x - toe * 0.5, r, D[1] - toe], [x + toe * 0.5, r, D[1] - toe]]], a + 2, p)
  if (web) f.sheet([[[x - r, r * 0.8, D[1]], [x, r * 0.8, D[1]], [x + r, r * 0.8, D[1]]], [[tips[0][0], r * 0.5, tips[0][2]], [tips[1][0], r * 0.5, tips[1][2] * 1], [tips[2][0], r * 0.5, tips[2][2]]]], a + 2, p)
}

/* ------------------------------------------------- pigeons, crows, gulls, sparrows, parakeets */

interface Dove {
  k: number
  /** Colours of head and body in pigeon-sized metres */ skin: Paint
  wing: Paint; quill: (d: Dab, i: number) => void; under?: number
  bill: { long: number; w: number; h: number; drop: number; color: number; tip?: number; cere?: number }
  eye: [iris: number, r: number]; legs: number
  tail: Fan & { long: number; rise?: number }
  span?: number; chord?: number; bars?: Fold['bars']; size?: number; plump?: number; neck?: number; tall?: number; web?: boolean; head?: number; level?: number
}
/** Birds that stand on two legs with a sloping back. Written down at the size of a street pigeon. */
function dove(q: number, o: Dove): Made {
  const f = new Flesh(q), k = o.k, near = q >= 0.5, P = o.plump ?? 1, N = o.neck ?? 1, H = o.head ?? 1, up = (o.tall ?? 1) * 0.062 - 0.062, lv = o.level ?? 0
  const Y = (y: number, z: number) => y + up + lv * z // a level back for gulls
  const hy = 0.245 + up + (N - 1) * 0.07, hz = -0.1 - (N - 1) * 0.015
  // Follow crown to back and chin to keel separately. The breast turns much more slowly than the nape.
  const chest = -0.11 - (P - 1) * 0.026, keel = Y(0.145, chest), belly = (y: number, z: number) => Y(y - (P - 1) * 0.05, z)
  const shape: Profile = [
    [0.008 * H, hy + 0.005 * H, hz - 0.014, hy - 0.01 * H, hz - 0.014],
    [0.015 * H, hy + 0.014 * H, hz - 0.009, hy - 0.016 * H, hz - 0.009],
    [0.019 * H, hy + 0.02 * H, hz + 0.001, hy - 0.019 * H, hz + 0.001],
    [0.021 * H, hy + 0.021 * H, hz + 0.014 * H, hy - 0.02 * H, hz + 0.008],
    [0.021 * H, hy + 0.014 * H, hz + 0.029 * H, hy - 0.025 * H, hz + 0.01],
    [0.02 * H, hy + 0.001, hz + 0.039 * H, hy - 0.033 * H, hz + 0.008],
    [0.022 * H, hy - 0.016, hz + 0.044 * H, lerp(hy - 0.033 * H, keel, 0.3), lerp(hz + 0.008, chest, 0.33)],
    [0.028 * H, lerp(hy - 0.016, Y(0.195, -0.023), 0.52), lerp(hz + 0.044 * H, -0.028, 0.4), lerp(hy - 0.033 * H, keel, 0.67), chest + 0.004],
    [0.039 * P, Y(0.199, -0.028), -0.028, keel, chest],
    [0.05 * P, Y(0.195, -0.01), -0.01, belly(0.118, chest + 0.007), chest + 0.007],
    [0.057 * P, Y(0.19, 0.011), 0.011, belly(0.1, -0.082), -0.082],
    [0.056 * P, Y(0.181, 0.036), 0.036, belly(0.09, -0.044), -0.044],
    [0.051 * P, Y(0.169, 0.062), 0.062, belly(0.086, 0.002), 0.002],
    [0.042 * P, Y(0.154, 0.087), 0.087, belly(0.087, 0.044), 0.044],
    [0.031 * P, Y(0.141, 0.111), 0.111, belly(0.094, 0.087), 0.087],
    [0.017, Y(0.129, 0.13), 0.13, Y(0.102, 0.126), 0.126],
    [0.007, Y(0.121, 0.138), 0.138, Y(0.109, 0.137), 0.137],
  ]
  const rows = scaleProfile(shape, k), station = (u: number) => u * (rows.length - 1)
  f.profile(rows, {
    bone: (_, _y, z, u) => {
      const i = station(u)
      if (i < 6) return [B.head, B.neck, ease(3.6, 6, i)]
      if (i < 10) return [B.neck, B.chest, ease(6, 10, i)]
      return [B.body, B.chest, ease(0.03, -0.05, z / k)]
    },
    paint: d => { d.size = (o.size ?? 0.0105) * k * lerp(0.62, 1, ease(6, 10, station(d.u))); o.skin(d) },
  })
  // Bill in two halves, with a gap between them
  const b = o.bill, bz = hz - 0.012, by = hy - 0.0035
  for (const s of near ? [1, -1] : [1]) f.limb(grow(k, [[0, by + s * b.h * 0.18, bz, b.w, b.h * (s > 0 ? 0.6 : 0.25), b.h * (s > 0 ? 0.2 : 0.55)], [0, by + s * b.h * 0.14 - b.drop * 0.2, bz - b.long * 0.55, b.w * 0.72, b.h * 0.42, b.h * 0.3], [0, by - b.drop + (s > 0 ? 0 : b.h * 0.05), bz - b.long * (s > 0 ? 1 : 0.92), b.w * 0.16, b.h * 0.12, b.h * (s > 0 ? 0.25 : 0.1)]]),
    { n: near ? 7 : 5, m: near ? 10 : 8, bone: B.head, paint: (d) => { ink(d, b.color); if (b.tip !== undefined) ink(d, b.tip, ease(0.7, 0.9, d.u)); d.cover = bare; d.rough = 0.35 }, k: 0 })
  if (near && b.cere !== undefined) f.limb(grow(k, [[0, by + b.h * 0.42, bz - b.long * 0.48, b.w * 0.7, b.h * 0.25], [0, by + b.h * 0.65, bz - b.long * 0.2, b.w * 1.25, b.h * 0.6], [0, by + b.h * 0.5, bz, b.w, b.h * 0.4]]), { n: 5, m: 8, k: 0, bone: B.head, paint: d => leg(d, b.cere!) })
  birdEye(f, rows, o.eye[1] * k * H, o.eye[0])
  const ty = Y(0.117, 0.12)
  tail(f, [0, ty * k, 0.115 * k], [0, (ty + (o.tail.rise ?? -0.15 * o.tail.long)) * k, (0.12 + o.tail.long) * k], { ...o.tail, w: o.tail.w * k })
  const span = (o.span ?? 1) * 0.33 * k, ch = (o.chord ?? 1) * k, sh: V3 = [0.03 * k * P, Y(0.172, -0.05) * k, -0.055 * k]
  f.both(() => {
    folded(f, {
      ctrl: wide3(k, [
        [[0.022, Y(0.193, -0.06), -0.052], [0.05 * P, Y(0.172, -0.065), -0.066], [0.052 * P, Y(0.13, -0.06), -0.06]],
        [[0.014, Y(0.194, -0.01), -0.01], [0.062 * P, Y(0.165, -0.01), -0.012], [0.057 * P, Y(0.112, 0), -0.008]],
        [[0.01, Y(0.183, 0.04), 0.04], [0.057 * P, Y(0.152, 0.04), 0.045], [0.052 * P, Y(0.112, 0.05), 0.05]],
        [[0.008, Y(0.162, 0.095), 0.1], [0.036 * P, Y(0.14, 0.095), 0.105], [0.036 * P, Y(0.118, 0.095), 0.1]],
      ]), size: 0.0125 * k, bars: o.bars, paint: (d) => o.wing(d), quill: o.quill, tip: [0.004 * k, Y(0.135, 0.15) * k, 0.17 * k], tipLow: [0.022 * k, Y(0.12, 0.15) * k, 0.155 * k], w: 0.02 * k,
    })
    if (span > 0.01) open(f, { lead: [sh, [sh[0] + span * 0.42, sh[1] + 0.01 * k, sh[2] - 0.035 * k], [sh[0] + span * 0.93, sh[1], sh[2] + 0.05 * k]], chord: [0.13 * ch, 0.115 * ch, 0.035 * ch], paint: (d) => { d.size = 0.014 * k; o.wing(Object.assign(d, { u: 0.25 + d.u * 0.75 })) }, quill: o.quill })
    const lx = 0.021 * k * P, y1 = 0.062 * (o.tall ?? 1) * k
    // Feathered thigh, then the bare part
    f.limb([[lx, y1 + 0.059 * k, 0.012 * k, 0.02 * k, 0.025 * k], [lx * 1.05, y1 + 0.022 * k, 0.018 * k, 0.0135 * k, 0.016 * k], [lx, y1, 0.02 * k, 0.0062 * k, 0.007 * k]], { n: 6, m: 10, bone: B.legs, paint: (d) => { d.size = 0.008 * k; o.skin(d) }, k: 0 })
    foot(f, lx, [y1, 0.02 * k], [0, 0.004 * k], 0.0036 * k * (o.web ? 0.9 : 1), 0.027 * k, o.legs, 0, o.web)
  }, other)
  const y1 = 0.062 * (o.tall ?? 1) * k, at = (y: number, z: number): V3 => [0, y * k, z * k]
  return { flesh: f, rig: { kind: 'bird', long: 0.33 * k, high: 0.2 * k, span, legs: [{ x: 0.021 * k * P, at: [[y1 + 0.05 * k, 0.005 * k], [y1, 0.02 * k], [0, 0.004 * k], [0, 0.004 * k]], bend: -1 }],
    at: { [B.body]: at(0.14 + up, 0.01), [B.chest]: at(0.15 + up, 0), [B.neck]: at(0.165 + up, -0.05), [B.head]: at(hy - 0.02, hz + 0.025), [B.tail]: at(Y(0.117, 0.12), 0.115), [B.foldR]: [sh[0], sh[1], sh[2]], [B.armR]: sh, [B.handR]: [sh[0] + span * 0.42, sh[1] + 0.01 * k, sh[2] - 0.02 * k] } } }
}

/** Street pigeon. Tone 0 is the wild blue-grey with two bars, 1 chequered dark, 2 mostly white with patches, 3 rusty. */
export function pigeon(q: number, tone = 0): Made {
  const base = [0x949eaf, 0x616977, 0xeeeae2, 0xb48f7c][tone], slate = [0x404c60, 0x303743, 0x606877, 0x784c40][tone]
  const wing = [0xb1bbca, 0x737e90, 0xf1efe9, 0xc7ab96][tone], dark = [0x272b35, 0x20232b, 0x454954, 0x723e2e][tone]
  const barred = tone === 0 || tone === 3, pied = tone === 2
  // Carry the colour of the crop onto the leading edge of the folded wing.
  const mantle: Paint = d => {
    const height = d.y - d.z * 0.28
    ink(d, base); ink(d, slate, ease(0.136, 0.19, height) * ease(-0.012, -0.064, d.z))
    const gloss = ease(0.164, 0.197, height) * ease(0.217, 0.195, d.y) * ease(-0.034, -0.066, d.z)
    const throat = ease(0.158, 0.19, d.y + (d.z + 0.08) * 0.25)
    ink(d, tone === 3 ? 0x853b43 : 0x773f74, gloss * (1 - throat) * 0.68)
    ink(d, tone === 3 ? 0x64714b : 0x207c68, gloss * throat * 0.72)
    d.sheen = gloss; d.rough = 0.76 - gloss * 0.32
  }
  return dove(q, {
    k: 1, tall: 0.78, plump: 1.09, head: 1.15, eye: [0xf08a2e, 0.0049], legs: 0xc75b67,
    bill: { long: 0.022, w: 0.0057, h: 0.0085, drop: 0.004, color: 0x4b4549, tip: 0x252731, cere: 0xf3efe7 },
    skin: (d) => {
      mantle(d)
      ink(d, wing, 0.52 * ease(0.119, 0.076, d.y))
      if (tone === 0) ink(d, 0xedeff0, ease(0.06, 0.098, d.z) * ease(0.14, 0.118, d.z) * ease(0.39, 0.15, Math.abs(d.v)))
      // Fine slate crown, dark lores and a narrow warm rim around the orange iris.
      const face = ease(0.199, 0.225, d.y)
      d.size *= 1 - 0.38 * face
      ink(d, base, ease(0.236, 0.258, d.y) * 0.19)
      ink(d, dark, face * ease(-0.099, -0.114, d.z) * 0.7)
      ink(d, 0xc69580, ease(0.009, 0.005, Math.hypot(d.y - 0.237, d.z + 0.099)) * 0.42)
    },
    wing: (d) => {
      const x = Math.abs(d.x), v = d.x < 0 ? -d.v : d.v, u = d.u
      mantle(d)
      const shield = Math.max(ease(-0.052, -0.009, d.z), ease(0.067, 0.11, x))
      ink(d, wing, shield); d.sheen *= 1 - shield; d.rough = lerp(d.rough, 0.72, shield)
      if (tone === 1) d.cover = mottled
      if (pied) {
        const patch = Math.hypot(u - (d.x < 0 ? 0.48 : 0.31), v * 0.32 - 0.1)
        ink(d, slate, ease(0.3, 0.19, patch))
      }
      // The spread wing samples the bars down the chord. The distant mesh resolves their combined shade.
      if (barred && q < 0.5) ink(d, dark, ease(0.36, 0.62, u) * 0.6)
      else if (barred && x > 0.08) {
        const distance = Math.min(Math.abs(u - 0.4), Math.abs(u - 0.7))
        ink(d, dark, ease(0.125, 0, distance) * ease(0.22, 0.15, x))
      }
      ink(d, dark, 0.24 * ease(0.46, 1, v) + 0.4 * ease(0.8, 1, u) + 0.9 * ease(0.175, 0.29, x))
    },
    bars: barred ? [[0.5, 0.57, 0.33, 1, dark], [0.7, 0.795, 0.2, 1, dark]] : undefined,
    quill: (d, i) => {
      ink(d, dark); ink(d, wing, 0.32 * ease(0.73, 0, d.u) + 0.065 * Math.abs(d.v) + 0.025 * (i % 2))
      d.rough = 0.57
    },
    tail: { long: 0.098, rise: -0.009, w: 0.028, n: 12, taper: 0.09, paint: (d, i) => {
      ink(d, base); ink(d, slate, 0.45)
      if (i === 0 || i === 11) ink(d, 0xe9e9e2, q < 0.5 ? 0.16 : pied ? 1 : Math.max(0, -d.v * Math.sign(d.x)))
      // The coarse fan has only three rows. Average the terminal band over its last panel.
      ink(d, dark, q < 0.5 ? 0.96 * d.u ** 2 : ease(0.47, 0.57, d.u))
      if (q >= 0.5) ink(d, base, 0.28 * ease(0.93, 1, d.u))
      d.rough = 0.62
    } },
  })
}
/** Carrion and hooded crows share the glossy black hood, flight feathers and rounded tail. */
export const crow = (q: number, hooded = 0): Made => {
  const k = 1.42, near = q >= 0.5
  const quill: Fan['paint'] = (d, i) => {
    const ridge = 1 - Math.abs(d.v), wear = ease(0.72, 1, d.u)
    ink(d, 0x15171d); ink(d, 0x303644, ridge * (0.68 + 0.18 * Math.cos(i * 2.4)))
    ink(d, 0x342f30, wear * 0.38)
    d.rough = 0.53 - ridge * 0.14 + wear * 0.06
  }
  const bird = dove(q, {
    k, plump: 0.84, head: 1.21, neck: 0.95, tall: 0.98, level: 0.1, span: 1.02, chord: 1.18, size: 0.011,
    eye: [0x593d29, 0.0043], legs: 0x29282b,
    bill: { long: 0.038, w: 0.0076, h: 0.0145, drop: 0.0058, color: 0x292a2e, tip: 0x131419 },
    skin: d => {
      const x = Math.abs(d.x) / k, y = d.y / k, z = d.z / k
      // The bib comes down to a point on the breast and sweeps up behind the cheek.
      const hood = ease(0.281, 0.303, y - z * 1.55 - x * 0.45), back = ease(0.112, 0.194, y)
      const ash = hooded ? (1 - hood) * ease(0.069, 0.098, y) : 0
      ink(d, 0x302e30); ink(d, 0x20232b, back); ink(d, 0x15161b, hood)
      ink(d, 0x313644, hood * ease(0.23, 0.258, y) * 0.65)
      ink(d, 0xb0aca4, ash); ink(d, 0x888d91, ash * back)
      d.rough = 0.68 - 0.14 * back - 0.04 * hood + 0.17 * ash
      d.sheen = (0.02 + 0.055 * back) * (1 - ash)
    },
    wing: d => {
      // Separate the blue-black coverts from the duller secondaries by gloss, with soft edges.
      const tip = ease(0.54, 1, d.u), flight = Math.max(ease(0.014, 0.029, d.size / k), tip)
      ink(d, 0x292d37); ink(d, 0x171920, flight * 0.74 + tip * 0.26)
      d.sheen = 0.09 - 0.055 * flight; d.rough = 0.48 + 0.07 * flight + 0.06 * tip
    },
    quill,
    tail: { long: 0.112, rise: -0.013, w: 0.029, n: 9, taper: 0.105, paint: (d, i) => quill(d, Math.abs(i - 4)) },
  })
  // Forward-pointing nasal bristles cover the base of the upper mandible.
  if (near) bird.flesh.sheet(wide3(k, [
    [[-0.009, 0.238, -0.108], [-0.005, 0.248, -0.108], [0, 0.252, -0.108], [0.005, 0.248, -0.108], [0.009, 0.238, -0.108]],
    [[-0.0075, 0.238, -0.114], [-0.005, 0.243, -0.114], [0, 0.245, -0.114], [0.005, 0.243, -0.114], [0.0075, 0.238, -0.114]],
    [[-0.0065, 0.238, -0.12], [-0.004, 0.242, -0.12], [0, 0.244, -0.12], [0.004, 0.242, -0.12], [0.0065, 0.238, -0.12]],
    [[-0.005, 0.238, -0.124], [-0.003, 0.241, -0.128], [0, 0.242, -0.125], [0.003, 0.241, -0.128], [0.005, 0.238, -0.124]],
  ]), B.head, d => { ink(d, 0x191a20); d.size = 0.004; d.rough = 0.59 })
  // The outer four primaries project well past the secondaries and sweep down over the tail.
  const at = (x: number, y: number, z: number): V3 => [x * k, y * k, z * k]
  bird.flesh.both(() => {
    for (const t of near ? steps(3) : [0.65]) {
      const root = mix(at(0.033, 0.123, 0.078), at(0.022, 0.155, 0.078), t)
      const tip = mix(at(0.024, 0.134, 0.177), at(0.012, 0.136, 0.207), t)
      const w = k * (near ? 0.0125 : 0.032)
      bird.flesh.blade(root, tip, w, [0.8, 0.6, 0], B.foldR, d => {
        d.cover = vane; d.size = w; quill(d, 6 + 3 * t)
      }, -0.09, near ? undefined : [1, 0.75, 0.38])
    }
  }, other)
  return bird
}
/** House sparrow. The hen has a buff eyebrow and a horn-coloured bill. */
export function sparrow(q: number, hen = 0): Made {
  const k = 0.47, bar = hen ? 0xd2b993 : 0xe7ddc9, chestnut = hen ? 0xa78b68 : 0x96603b
  return dove(q, {
    k, plump: 1.12, head: 1.55, neck: 0.82, tall: 0.85, span: 0.8, size: 0.0095, eye: [0x482f1e, 0.0046], legs: 0xb88370,
    bill: { long: 0.027, w: 0.0092, h: 0.0145, drop: 0.0038, color: hen ? 0xb4946c : 0x292625, tip: hen ? 0x594638 : 0x171719 },
    skin: d => {
      // Follow the profile from the bill through the eye (2), nape (5) and breast (8).
      const s = 16 * d.u, v = Math.abs(d.v), x = Math.abs(d.x) / k, y = d.y / k
      ink(d, hen ? 0xb9a689 : 0xb6afa3)
      ink(d, 0xd9d2c3, ease(0.53, 0.93, v) * ease(0.16, 0.09, y) * 0.75)
      const back = ease(0.55, 0.3, v) * ease(0.116, 0.142, y + 0.22 * d.z / k)
      ink(d, chestnut, back)
      ink(d, 0x89735e, back * ease(10, 14, s))
      const streak = ease(0.011, 0.002, Math.abs(x - 0.013)) * (0.65 + 0.3 * Math.cos(s * 2.5))
      ink(d, 0x44342b, back * ease(6, 7, s) * ease(13, 11, s) * streak)
      if (y < 0.122 || s >= 9) return
      ink(d, hen ? 0xc9b18b : 0xdad7cb, ease(0.33, 0.49, v) * ease(6.8, 4, s))
      ink(d, hen ? 0x887052 : 0x804224, ease(0.48, 0.37, v - 0.12 * ease(2.8, 5, s)) * ease(6.5, 5, s))
      const eye = Math.abs(v - 0.42 - 0.1 * ease(2, 0, s))
      if (hen) {
        ink(d, 0xe4c998, ease(0.11, 0.03, Math.abs(v - 0.28)) * ease(5, 3.8, s))
        ink(d, 0x584332, ease(0.12, 0.035, eye) * ease(4.8, 2.3, s))
      } else {
        ink(d, 0x93918b, ease(0.31, 0.22, v + 0.08 * ease(3, 5, s)) * ease(5.6, 4, s))
        ink(d, 0x211e1c, ease(0.15, 0.085, eye) * ease(3.4, 2.1, s))
        ink(d, 0xeee6d4, ease(0.7, 0.25, Math.abs(s - 2.9)) * ease(0.09, 0.025, Math.abs(v - 0.33)))
        // The narrow black chin fans out into a bib, tapering to a point on the breast.
        const chin = v + 0.29 * ease(2.2, 0, s) + 0.12 * ease(4.5, 7, s)
        ink(d, 0x201e1d, ease(0.76, 0.9, chin) * ease(8.95, 7.85, s + 6 * (1 - v) ** 1.5))
      }
    },
    bars: [[0.32, 0.363, 0.33, 0.8, bar], [0.605, 0.63, 0.44, 0.8, 0xc9a579]],
    wing: d => {
      const x = Math.abs(d.x) / k, across = (1 + Math.sign(d.x) * d.v) * 0.5
      d.cover = mottled; d.size *= 0.72
      ink(d, hen ? 0xb99c74 : 0xa9744d)
      ink(d, 0x59493d, Math.max(ease(0.44, 0.91, d.u), ease(0.08, 0.19, x)))
      const streak = ease(-0.45, 0.65, Math.cos(6 * Math.PI * across + 2 * d.u))
      ink(d, 0x382a23, streak * ease(0.03, 0.23, d.u) * ease(0.17, 0.08, x) * 0.85)
      // On the spread wing u runs down the chord; keep the pale covert tips in a spanwise row.
      if (x > 0.075) ink(d, bar, ease(0.15, 0.01, Math.abs(d.u - 0.55)) * ease(0.19, 0.125, x) * 0.52)
      else if (q < 0.5) ink(d, bar, ease(0.09, 0.02, Math.abs(d.u - 0.37)) * 0.32)
      // Buff edging rounds the square leading corner into the flank.
      ink(d, hen ? 0xd0bfa5 : 0xd0c8b9, ease(0.61, 1, across) * ease(0.43, 0, d.u) * ease(0.09, 0.07, x))
    },
    quill: d => { ink(d, 0x443831); ink(d, 0xb38a5d, Math.abs(d.v) * lerp(0.52, 0.19, d.u)); d.rough = 0.62 },
    tail: { long: 0.11, w: 0.028, n: 12, taper: -0.05, rise: 0.003, paint: (d, i) => {
      ink(d, 0x51423a); ink(d, 0xa18160, Math.abs(d.v) * (i === 0 || i === 11 ? 0.5 : 0.2))
      d.rough = 0.66
    } },
  })
}
/** Rose-ringed parakeet. Only the adult male has the black chin and rose collar. */
export const parakeet = (q: number, ring = 1): Made => {
  const k = 0.86, long = 0.244, rise = -0.045
  const primary: Paint = d => {
    ink(d, 0x286744); ink(d, 0x1a323b, ease(0.21, 0.94, d.u))
    ink(d, 0x509633, Math.abs(d.v) * (0.54 - 0.29 * d.u))
    d.rough = 0.54
  }
  const bird = dove(q, {
    k, plump: 0.86, head: 1.34, neck: 0.96, tall: 0.6, span: 0.9, chord: 0.86, size: 0.009,
    eye: [0xf2dfa0, 0.0046], legs: 0x817c79,
    bill: { long: 0.013, w: 0.0095, h: 0.014, drop: 0.009, color: 0x4c2626, tip: 0x241d21 },
    skin: d => {
      const z = d.z / k, v = Math.abs(d.v), station = 16 * d.u
      ink(d, 0x67ad38)
      ink(d, 0x429846, ease(0.04, 0.13, z))
      ink(d, 0xa9d557, ease(0.36, 0.96, v))
      if (z > -0.03 || station > 7) return
      ink(d, 0x8bcc3f, ease(6.7, 3.5, station))
      ink(d, 0xd0df83, ease(1, 0.45, Math.hypot((station - 2) / 0.88, (v - 0.42) / 0.13)))
      ink(d, 0x26301f, ease(0.11, 0.02, Math.abs(v - 0.42)) * ease(2.1, 1.25, station) * (ring ? 1 : 0.58))
      // Follow the head sections: the collar turns forward and widens under the bill.
      const chin = ease(0.44, 0.95, v), band = station + 1.82 * chin, nape = ease(0.64, 0.32, v)
      ink(d, 0x6bc3b2, nape * ease(2.7, 4.9, station) * ease(5.9, 5.3, station) * (ring ? 0.86 : 0.33))
      ink(d, ring ? 0xf18a90 : 0x97c953, nape * ease(5.12, 5.48, band) * ease(6.25, 5.87, band))
      if (ring) ink(d, 0x181b1c, ease(0.28, 0.48, v) * ease(4.55, 4.95, band + 3.6 * chin) * ease(5.43, 5.15, band))
    },
    wing: d => {
      const outer = ease(0.085, 0.27, Math.abs(d.x) / k)
      ink(d, 0x85bf39)
      ink(d, 0x48963b, ease(0.1, 0.62, d.u))
      ink(d, 0x246840, ease(0.52, 1, d.u))
      ink(d, 0x23484a, outer * ease(0.25, 0.75, d.u + 0.23 * outer))
      d.rough = 0.65
    },
    quill: primary,
    tail: { long, rise, w: 0.023, n: 8, taper: 0.54, paint: (d, i) => {
      const outer = ease(0.5, 3.5, Math.abs(i - 3.5))
      ink(d, 0x299e8d); ink(d, 0x226a91, ease(0.2, 0.85, d.u))
      ink(d, 0x65aa34, outer); ink(d, 0xd5dc5a, ease(0.73, 1, d.u) * (0.16 + 0.84 * outer))
      d.rough = 0.55
    } },
  })
  // The long primaries meet over the tail beyond the shorter folded feathers.
  const f = bird.flesh, rump = bird.rig.at[B.tail]!
  f.both(() => f.blade([0.026 * k, 0.12 * k, 0.1 * k], [0.006 * k, 0.087 * k, 0.21 * k],
    0.026 * k, [0.8, 0.6, 0], B.foldR, d => { d.cover = vane; d.size = 0.026 * k; primary(d) },
    0, q < 0.5 ? [0.8, 0.5, 0.24] : undefined), other)
  // Keep the undersides of the graduated feathers overlapping in profile.
  f.vane(steps(q < 0.5 ? 3 : 7).map(t => {
    const w = 0.009 + 0.011 * Math.sin(Math.PI * t) - 0.007 * t ** 3
    const y = rump[1] + k * (rise * t + 0.011 * Math.sin(Math.PI * t) - 0.002)
    return [1, 0, -1].map(e => [e * w * k, y - Math.abs(e) * w * k * 0.63, rump[2] + k * long * t] as V3)
  }), B.tail, d => {
    ink(d, 0x247b86); ink(d, 0x76a63b, Math.abs(d.v) * ease(1, 0.45, d.u))
    d.cover = vane; d.size = 0.021 * k; d.rough = 0.58
  })
  // The scarlet upper mandible hooks back around the shorter, dark lower jaw.
  const head = bird.rig.at[B.head]!, y = head[1] / k + 0.02, z = head[2] / k - 0.025
  bird.flesh.limb(grow(k, [
    [0, y - 0.022, z - 0.027, 0.0007, 0.0008], [0, y - 0.016, z - 0.030, 0.0035, 0.0026],
    [0, y - 0.008, z - 0.029, 0.0075, 0.005, 0.004], [0, y - 0.002, z - 0.024, 0.0105, 0.0075, 0.005],
    [0, y + 0.001, z - 0.017, 0.0115, 0.008, 0.0065], [0, y + 0.002, z - 0.009, 0.009, 0.007],
  ]), { n: 11, m: 12, bone: B.head, k: 0, cap: [true, false], paint: d => {
    ink(d, 0xb51e22); ink(d, 0xee4931, ease(-0.15, 0.88, d.ny))
    ink(d, 0x3b2425, ease(0.24, 0.05, d.u)); ink(d, 0xd4ad8b, ease(0.74, 0.9, d.u))
    d.cover = bare; d.rough = 0.35
  } })
  return bird
}
/** Gull. 0 herring gull, 1 black-headed gull in summer dress. */
export function gull(q: number, small = 0): Made {
  const f = new Flesh(q), near = q >= 0.5, k = small ? 1.12 : 1.66, up = small ? 0 : 0.062 * 0.18
  const at = (x: number, y: number, z: number): V3 => [x * k, (y + up) * k, z * k]
  const white = 0xf8f8f4, mantle = small ? 0xb9c2cc : 0xa6b1bf, black = 0x191d25, pink = small ? 0xb63529 : 0xd49388
  // A low forehead, full throat and long level saddle. Both coats use the same bend stations.
  const outline: Profile = [
    [0.009, 0.244, -0.119, 0.222, -0.119], [0.017, 0.256, -0.112, 0.217, -0.112],
    [0.022, 0.263, -0.1, 0.214, -0.1], [0.026, 0.265, -0.085, 0.211, -0.094],
    [0.026, 0.259, -0.069, 0.207, -0.093], [0.025, 0.246, -0.059, 0.198, -0.097],
    [0.026, 0.226, -0.055, 0.179, -0.109], [0.033, 0.207, -0.044, 0.151, -0.116],
    [0.043, 0.195, -0.026, 0.117, -0.114], [0.051, 0.191, -0.006, 0.095, -0.1],
    [0.057, 0.19, 0.015, 0.082, -0.073], [0.056, 0.188, 0.038, 0.078, -0.035],
    [0.05, 0.182, 0.065, 0.082, 0.003], [0.04, 0.175, 0.09, 0.093, 0.041],
    [0.028, 0.166, 0.11, 0.11, 0.081], [0.017, 0.156, 0.13, 0.129, 0.117], [0.007, 0.15, 0.14, 0.139, 0.138],
  ]
  const rows: Profile = outline.map(([w, y, z, h, l]) => [w * k, (y + up) * k, z * k, (h + up) * k, l * k])
  f.profile(rows, {
    bone: (_, _y, z, u) => {
      const i = u * (rows.length - 1)
      if (i < 6) return [B.head, B.neck, ease(3.6, 6, i)]
      if (i < 10) return [B.neck, B.chest, ease(6, 10, i)]
      return [B.body, B.chest, ease(0.03, -0.05, z / k)]
    },
    paint: d => {
      const i = d.u * (rows.length - 1), v = Math.abs(d.v)
      d.size = k * lerp(0.0045, 0.012, ease(4, 10, i))
      ink(d, white); ink(d, 0xdde2e6, ease(0.6, 1, v) * ease(5, 11, i))
      ink(d, mantle, ease(7, 9.5, i) * ease(14.5, 12, i) * ease(0.49, 0.24, v))
      const orbit = Math.hypot((i - 2) / 0.65, (v - 0.42) / 0.094)
      if (small) {
        // The brown summer hood sweeps back around a pair of white eye crescents.
        ink(d, 0x49332b, ease(5.5, 5, i + 0.55 * v)); ink(d, 0x261e20, ease(3.4, 4.7, i) * ease(5.35, 4.85, i + 0.55 * v))
        if (near) ink(d, white, ease(1.35, 0.9, orbit) * ease(0.025, 0.07, Math.abs(v - 0.42)))
      } else if (near) ink(d, 0xd77831, ease(1.23, 0.75, orbit))
    },
  })
  birdEye(f, rows, (small ? 0.0048 : 0.0044) * k, small ? 0x3a2218 : 0xf1dc85)
  // Tip to gape. The lower jaw of the herring gull deepens just before the hook.
  const bill: Ring[] = small ? [
    [0, 0.227, -0.15, 0.0007, 0.0007], [0, 0.229, -0.14, 0.0026, 0.0037, 0.0029],
    [0, 0.23, -0.126, 0.0034, 0.0043, 0.0035], [0, 0.231, -0.114, 0.005, 0.006, 0.004],
  ] : [
    [0, 0.224 + up, -0.153, 0.0009, 0.001], [0, 0.228 + up, -0.15, 0.0032, 0.0042, 0.002],
    [0, 0.229 + up, -0.144, 0.004, 0.0065, 0.006], [0, 0.229 + up, -0.134, 0.0046, 0.0063, 0.0046],
    [0, 0.23 + up, -0.114, 0.0068, 0.009, 0.006],
  ]
  f.limb(grow(k, bill), { n: 14, m: 16, k: 0, cap: [true, false], bone: B.head, paint: d => {
    const v = Math.abs(d.v)
    d.cover = bare; d.rough = 0.36
    ink(d, small ? 0xaa2f23 : 0xf2bd32); ink(d, small ? 0x472325 : 0xffe6a5, ease(0.2, 0.04, d.u))
    if (!near) return
    ink(d, 0x542a1b, ease(0.08, 0, Math.abs(v - 0.5)) * 0.56)
    ink(d, 0x422b1f, ease(0.135, 0.035, Math.abs(d.u - 0.63)) * ease(0.11, 0.02, Math.abs(v - 0.375)))
    if (!small) ink(d, 0xd3381b, ease(0.17, 0.07, Math.abs(d.u - 0.25)) * ease(0.5, 0.62, v))
  } })
  const shoulder = at(0.0294, 0.16, -0.055), span = (small ? 1.35 : 1.28) * 0.33 * k
  const wrist: V3 = [shoulder[0] + span * 0.42, shoulder[1] + 0.01 * k, -0.075 * k]
  const rump = at(0, 0.1458, 0.115), hip = 0.021 * 0.98 * k, hock = (0.062 + up) * k
  tail(f, rump, at(0, 0.143, 0.183), { n: 12, w: 0.033 * k, taper: 0.055, paint: d => {
    ink(d, 0xd8dfe5); ink(d, white, ease(0.05, 0.8, d.u)); d.rough = 0.67
  } })
  const primary: Fan['paint'] = (d, i) => {
    ink(d, small ? white : mantle)
    // On the folded wing the shafts overlap at different heights. Line the black wedge up with the tertials.
    const folded = Math.abs(d.x) < 0.1 * k
    const tip = folded ? ease(small ? 0.122 : 0.095, small ? 0.15 : 0.13, d.z / k + 0.002 * i)
      : ease(small ? 0.64 : 0.31, small ? 0.82 : 0.51, d.u + 0.042 * i)
    ink(d, black, tip)
    if (!small && near) {
      // White tips and larger mirrors on the outermost black primaries.
      const mirror = ease(3.5, 5, i) * ease(0.68, 0.82, d.u) * (1 - Math.abs(d.v))
      ink(d, white, Math.max(mirror, ease(0.89, 1, d.u) * (1 - 0.85 * Math.abs(d.v))))
    }
    d.rough = 0.58
  }
  f.both(() => {
    folded(f, {
      ctrl: [
        [at(0.02, 0.187, -0.049), at(0.05, 0.159, -0.065), at(0.055, 0.123, -0.042)],
        [at(0.012, 0.192, -0.008), at(0.062, 0.158, -0.01), at(0.054, 0.107, -0.008)],
        [at(0.008, 0.19, 0.052), at(0.055, 0.159, 0.05), at(0.043, 0.117, 0.055)],
        [at(0.006, 0.17, 0.114), at(0.031, 0.155, 0.114), at(0.029, 0.135, 0.1)],
      ], size: 0.011 * k, w: 0.014 * k, quill: primary, tip: at(0.003, 0.162, 0.204), tipLow: at(0.025, 0.145, 0.158),
      paint: d => {
        ink(d, mantle); ink(d, 0x8292a5, 0.45 * ease(0.33, 0.94, d.u))
        ink(d, white, ease(0.89, 0.99, d.u)); d.rough = 0.72
      },
    })
    open(f, {
      lead: [shoulder, wrist, [shoulder[0] + span * 0.93, shoulder[1], 0.026 * k]],
      chord: [0.126 * k, 0.11 * k, 0.012 * k], quill: primary, paint: d => {
        const reach = (Math.abs(d.x) - shoulder[0]) / span
        ink(d, mantle); ink(d, white, ease(0.83, 1, d.u))
        if (small) ink(d, white, ease(0.42, 0.68, reach) * ease(0.78, 0.24, d.u))
        ink(d, black, ease(0.77, 0.89, reach + (small ? 0.2 * d.u - 0.07 : 0.1 * d.u)))
      },
    })
    f.limb([
      [hip, hock + 0.056 * k, 0.01 * k, 0.019 * k, 0.023 * k], [hip, hock + 0.025 * k, 0.016 * k, 0.014 * k, 0.016 * k],
      [hip, hock, 0.02 * k, 0.0046 * k, 0.005 * k],
    ], { n: 6, m: 10, k: 0, bone: B.legs, paint: d => { ink(d, 0xe8ebed); ink(d, pink, ease(0.74, 0.9, d.u)); d.size = 0.007 * k } })
    foot(f, hip, [hock, 0.02 * k], [0, 0.004 * k], 0.0034 * k, 0.03 * k, pink, 0, true)
  }, other)
  return { flesh: f, rig: { kind: 'bird', long: 0.33 * k, high: 0.2 * k, span,
    legs: [{ x: hip, at: [[hock + 0.05 * k, 0.005 * k], [hock, 0.02 * k], [0, 0.004 * k], [0, 0.004 * k]], bend: -1 }],
    at: { [B.body]: at(0, 0.14, 0.01), [B.chest]: at(0, 0.15, 0), [B.neck]: at(0, 0.165, -0.05), [B.head]: at(0, 0.2278, -0.0756),
      [B.tail]: rump, [B.foldR]: shoulder, [B.armR]: shoulder, [B.handR]: wrist } } }
}
/** Hen or cock of the yard. */
export function chicken(q: number, cock = 0): Made {
  const f = new Flesh(q), near = q >= 0.5, y = cock ? 0.41625 : 0.38475, z = cock ? -0.15945 : -0.1527
  const shoulder: V3 = [0.0603, 0.27165, -0.0825], rump: V3 = [0, 0.15855, 0.1725], x = 0.04221, hock = 0.09765
  // The crop bulges ahead of the neck. Keep the saddle high over the fluffy vent and the roots of the tail.
  const rows: Profile = [
    [0.011, y + 0.005, z - 0.021, y - 0.012, z - 0.021], [0.02, y + 0.015, z - 0.013, y - 0.018, z - 0.013],
    [0.027, y + 0.022, z + 0.0015, y - 0.022, z + 0.0015], [0.03, y + 0.022, z + 0.016, y - 0.025, z + 0.01],
    [0.031, y + 0.011, z + 0.031, y - 0.031, z + 0.013], [0.032, y - 0.011, z + 0.043, y - 0.043, z + 0.012],
    [0.039, y - 0.04, z + 0.05, y - 0.065, z + 0.001], [0.056, cock ? 0.313 : 0.304, -0.069, cock ? 0.297 : 0.291, -0.171],
    [0.083, 0.288, -0.039, 0.247, -0.18], [0.105, 0.28, -0.002, 0.199, -0.171],
    [0.115, 0.273, 0.036, 0.158, -0.14], [0.114, 0.264, 0.075, 0.132, -0.093],
    [0.105, 0.257, 0.107, 0.116, -0.032], [0.091, 0.251, 0.137, 0.116, 0.038],
    [0.069, 0.244, 0.165, 0.128, 0.097], [0.043, 0.232, 0.196, 0.146, 0.151], [0.018, 0.216, 0.213, 0.174, 0.198],
  ]
  const down: Paint = d => {
    ink(d, cock ? 0x222127 : 0x99512c)
    ink(d, cock ? 0x37302c : 0xd5a36d, ease(0.198, 0.113, d.y) * ease(-0.15, 0.04, d.z))
    ink(d, cock ? 0x162626 : 0x69391f, ease(0.09, 0.2, d.z) * ease(0.13, 0.19, d.y))
  }
  f.profile(rows, {
    bone: (_, _y, z, u) => {
      const i = u * (rows.length - 1)
      if (i < 6) return [B.head, B.neck, ease(3.6, 6, i)]
      if (i < 10) return [B.neck, B.chest, ease(6, 10, i)]
      return [B.body, B.chest, ease(0.045, -0.075, z)]
    },
    paint: d => {
      const i = d.u * (rows.length - 1), v = Math.abs(d.v)
      down(d)
      const hackle = ease(9.8, 7.6, i + 1.6 * v), saddle = ease(0.45, 0.14, v) * ease(15.7, 13, i)
      ink(d, cock ? 0xad4518 : 0x8d4220, saddle)
      ink(d, cock ? 0xd47522 : 0xbd6e32, hackle)
      const streak = 0.5 + 0.5 * Math.cos(v * Math.PI * 10 + i * 0.36)
      ink(d, cock ? 0xf5b446 : 0xe9a957, streak * (hackle * (cock ? 0.73 : 0.47) + saddle * 0.15))
      ink(d, cock ? 0x472419 : 0x532c1d, (1 - streak) * ease(3, 6, i) * hackle * (cock ? 0.68 : 0.4))
      d.size = lerp(0.009, 0.019, ease(4, 9, i)); d.rough = cock ? 0.55 : 0.74
      d.sheen = cock ? 0.36 * (1 - Math.max(hackle, saddle)) : 0
      if (i > 5) return
      // Bare lores narrow around the eye, then run back and down into the earlobe.
      const eye = Math.hypot((i - 2) / 1.55, (v - 0.42) / 0.26), lobe = Math.hypot((i - 3.55) / 0.85, (v - 0.62) / 0.19)
      const skin = Math.max(ease(1.3, 0.85, eye), ease(1.2, 0.65, lobe), ease(2.2, 0.9, i))
      ink(d, 0xb42821, skin); ink(d, 0xe87856, ease(0.76, 0.4, eye) * 0.7)
      ink(d, 0xe36c53, ease(0.92, 0.4, lobe) * 0.66)
      if (skin > 0.55) { d.cover = bare; d.rough = 0.58 }
    },
  })
  birdEye(f, rows, 0.0071, 0xe99532)
  // Arched culmen, slit nostrils and a shorter lower jaw tucked under the hooked tip. Both run tip to base.
  f.limb([
    [0, y - 0.014, z - 0.045, 0.0014, 0.0013], [0, y - 0.009, z - 0.039, 0.0058, 0.0039, 0.0016],
    [0, y - 0.006, z - 0.028, 0.0097, 0.008, 0.002], [0, y - 0.005, z - 0.015, 0.013, 0.01, 0.003],
  ], { n: 8, m: 10, bone: B.head, k: 0, cap: [true, false], paint: d => {
    const side = Math.abs(d.v)
    ink(d, 0xe4ac4d); ink(d, 0xf3d494, ease(0.55, 0.06, d.u)); ink(d, 0x704632, ease(0.54, 0.77, side))
    ink(d, 0x492c1a, ease(0.16, 0.045, Math.abs(d.u - 0.57)) * ease(0.14, 0.025, Math.abs(side - 0.4)))
    d.cover = bare; d.rough = 0.36
  } })
  if (near) f.limb([
    [0, y - 0.011, z - 0.04, 0.0021, 0.0013], [0, y - 0.009, z - 0.03, 0.008, 0.0015, 0.0042],
    [0, y - 0.008, z - 0.013, 0.012, 0.002, 0.007],
  ], { n: 5, m: 8, bone: B.head, k: 0, cap: [true, false], paint: d => {
    ink(d, 0xd99a45); ink(d, 0x693a24, ease(-0.46, 0.15, d.ny)); d.cover = bare; d.rough = 0.4
  } })
  // A fleshy single comb, thick at the crown with uneven points and a swept-back blade.
  const red: Paint = d => {
    ink(d, 0x952026); ink(d, 0xdf3028, ease(-0.042, 0.033, d.y - y)); d.cover = bare; d.rough = 0.56; d.size = 0.008
  }
  const crest = near ? [0, 0.53, 0.36, 0.81, 0.52, 0.95, 0.57, 1, 0.53, 0.8, 0.44, 0.56, 0.38, 0] : [0, 0.76, 0.5, 1, 0.58, 0.7, 0]
  f.sheet(crest.map((peak, i) => {
    const t = i / (crest.length - 1), arch = Math.sin(t * Math.PI), base = y + 0.009 + 0.01 * arch
    const top = base + 0.002 + peak * (cock ? 0.0252 : 0.014), w = (cock ? 0.006 : 0.004) * (0.12 + arch)
    const root = z - 0.019 + 0.05 * t, tip = z - 0.022 + (cock ? 0.076 : 0.065) * t
    return (near ? [1, 0.75, 0, -0.75, -1] : [1, 0, -1]).map(e => {
      const h = 1 - Math.abs(e) ** 3
      return [w * e, lerp(base, top, h), lerp(root, tip, h)] as V3
    })
  }), B.head, red)
  f.both(() => {
    const drop = cock ? 0.064 : 0.041
    f.limb([[0.006, y - 0.01, z - 0.013, 0.005, 0.008], [0.011, y - drop * 0.72, z - 0.018, 0.0058, cock ? 0.016 : 0.012],
      [0.009, y - drop, z - 0.017, 0.003, 0.005]], { n: 6, m: 7, bone: B.head, k: 0, cap: [false, true], paint: red })
    folded(f, {
      ctrl: [
        [[0.044, 0.269, -0.093], [0.073, 0.231, -0.108], [0.065, 0.204, -0.093]],
        [[0.032, 0.277, -0.033], [0.125, 0.229, -0.04], [0.089, 0.157, -0.026]],
        [[0.029, 0.265, 0.043], [0.126, 0.217, 0.034], [0.084, 0.157, 0.039]],
        [[0.022, 0.235, 0.127], [0.085, 0.207, 0.137], [0.07, 0.181, 0.104]],
      ], size: 0.012, tip: [0.047, 0.185, 0.196], tipLow: [0.061, 0.171, 0.159], n: 5, w: 0.018,
      paint: d => {
        const low = 0.5 + 0.5 * d.v * Math.sign(d.x), bar = ease(0.42, 0.7, d.u + 0.15 * low)
        ink(d, cock ? 0xa53e1b : 0xc07b43); ink(d, cock ? 0x612518 : 0xa85c31, low)
        ink(d, cock ? 0x18312f : 0x874624, bar)
        d.cover = cock ? feather : mottled; d.sheen = cock ? 0.62 * bar : 0; d.rough = 0.73 - d.sheen * 0.45
      },
      quill: d => { ink(d, cock ? 0x1b2023 : 0x60351f); ink(d, 0x9b4e23, Math.abs(d.v) * (1 - 0.76 * d.u)); d.rough = 0.54 },
    })
    // Feathered trousers taper onto the hock. The shank broadens again just above the toes.
    f.limb([[x, 0.182, 0.0075, 0.041, 0.052], [x, 0.134, 0.021, 0.029, 0.036], [x, hock, 0.03, 0.013, 0.014]],
      { n: 6, m: 9, bone: B.legs, k: 0, paint: d => { down(d); d.size = 0.014 } })
    f.limb([[x, hock, 0.03, 0.01, 0.011], [x, 0.053, 0.019, 0.007, 0.0076], [x, 0.009, 0.006, 0.01, 0.009]],
      { n: 8, m: 7, bone: B.legs + 1, k: 0, paint: d => {
        leg(d, 0xb57b37); ink(d, 0xe8b854, ease(0.22, 0.74, Math.abs(d.v)) * ease(0, 0.36, d.u))
      } })
    for (const [dx, dz] of [[-0.029, -0.039], [0, -0.057], [0.034, -0.04], [-0.007, 0.03]]) {
      if (near) f.limb([
        [x, 0.008, 0.006, 0.006, 0.006], [x + dx * 0.53, 0.0048, 0.006 + dz * 0.53, 0.0041, 0.0045],
        [x + dx * 0.82, 0.0044, 0.006 + dz * 0.82, 0.0033, 0.0035], [x + dx, 0.0011, 0.006 + dz, 0.0008, 0.0008],
      ], { n: 6, m: 5, bone: B.legs + 2, k: 0, paint: d => {
        leg(d, 0xcf903d); ink(d, 0xf0c777, ease(-0.4, 0.7, d.ny) * 0.62); ink(d, 0x806347, ease(0.75, 0.94, d.u))
      } })
      else f.sheet([[[x - 0.006, 0.009, 0.006], [x + 0.006, 0.009, 0.006]], [[x + dx - 0.002, 0, 0.006 + dz], [x + dx + 0.002, 0, 0.006 + dz]]], B.legs + 2, d => leg(d, 0xcd9648))
    }
  }, other)
  // Bury the fan and the bases of the sickles inside the rump even as the tail tilts.
  tail(f, [0, 0.187, 0.15], [0, cock ? 0.306 : 0.312, 0.3015], { w: 0.055, n: 7, taper: 0.26, paint: (d, i) => {
    ink(d, cock ? 0x19302c : 0x653a22); ink(d, cock ? 0x121921 : 0x352421, ease(0.35, 1, d.u))
    ink(d, cock ? 0x26554c : 0x9d6136, Math.abs(d.v) * (0.12 + 0.08 * Math.abs(i - 3))); d.rough = cock ? 0.37 : 0.6
  } })
  if (cock) f.both(() => {
    for (let i = 0; i < (near ? 3 : 1); i++) {
      const length = 0.26 - i * 0.038
      f.vane(steps(near ? 10 : 4).map(t => {
        const w = 0.016 * (1 - 0.92 * t ** 3), arch = length * t * (2.6 - 2.8 * t)
        return [1, 0, -1].map(e => [0.009 + i * 0.012 + t * (0.018 + i * 0.011) + e * w * 0.65,
          rump[1] + 0.03 * (1 - t) + arch + (e ? e * w * 0.7 : 0.001), rump[2] - 0.025 * (1 - t) + length * t * (0.4 + 0.6 * t)] as V3)
      }), B.tail, d => { ink(d, 0x102626); ink(d, 0x276157, (1 - Math.abs(d.v)) * 0.65); d.cover = vane; d.size = 0.032; d.rough = 0.35 })
    }
  }, other)
  const span = 0.0001 * 0.33 * 1.5
  return { flesh: f, rig: { kind: 'bird', long: 0.495, high: 0.3, span, legs: [{ x, at: [[hock + 0.075, 0.0075], [hock, 0.03], [0, 0.006], [0, 0.006]], bend: -1 }],
    at: { [B.body]: [0, 0.21465, 0.015], [B.chest]: [0, 0.22965, 0], [B.neck]: [0, 0.25215, -0.075], [B.head]: [0, y - 0.03, z + 0.0375],
      [B.tail]: rump, [B.foldR]: shoulder, [B.armR]: shoulder, [B.handR]: [shoulder[0] + span * 0.42, shoulder[1] + 0.015, shoulder[2] - 0.03] } } }
}

/* ------------------------------------------------------------------- on the water */

interface Swim {
  profile: Profile; bill: Ring[]; skin: Paint; billPaint: Paint; size: number
  wing: Omit<Fold, 'paint' | 'quill'>; wingPaint: Paint; quill: (d: Dab, i: number) => void
  eye: { r: number; iris: number }; tail: Fan & { root: V3; tip: V3 }; rig: Rig; neckBones: Hold
}
/** Floating bird; y = 0 is the water. */
function swimmer(q: number, o: Swim): Made {
  const f = new Flesh(q), shoulder = o.rig.at[B.neck]![2]
  f.profile(o.profile, {
    bone: (x, y, z, u) => {
      const [a, b, weight] = o.neckBones(x, y, z, u)
      return [a, b, a === B.body ? weight * ease(shoulder * 0.45, shoulder, z) : weight]
    },
    paint: d => { d.size = o.size * lerp(0.45, 1, ease(shoulder * 1.15, shoulder * 0.72, d.z)); o.skin(d) },
  })
  f.limb(o.bill, { n: q < 0.5 ? 8 : 13, m: 12, bone: B.head, paint: (d) => { d.cover = bare; d.rough = 0.4; o.billPaint(d) }, k: 0 })
  birdEye(f, o.profile, o.eye.r, o.eye.iris)
  tail(f, o.tail.root, o.tail.tip, o.tail)
  f.both(() => folded(f, { ...o.wing, paint: o.wingPaint, quill: o.quill }), other)
  return { flesh: f, rig: o.rig }
}
const swimRig = (long: number, high: number, at: Rig['at']): Rig => ({ kind: 'swimmer', legs: [], long, high, span: 0, at })

/** Mute swan, wings a little raised. */
export const swan = (q: number): Made => {
  const near = q >= 0.5, black = 0x15161a
  const flight: Paint = d => {
    ink(d, 0xd2d6d8); ink(d, 0xfaf9f4, ease(0.05, 0.92, d.u))
    ink(d, 0xc3c6c7, Math.abs(d.v) * 0.24); d.rough = 0.69
  }
  const m = swimmer(q, {
    size: 0.024, profile: [
      [0.019, 0.756, -0.505, 0.721, -0.482], [0.027, 0.779, -0.486, 0.725, -0.471],
      [0.034, 0.796, -0.46, 0.729, -0.456], [0.04, 0.815, -0.422, 0.735, -0.427],
      [0.037, 0.807, -0.365, 0.742, -0.392], [0.032, 0.765, -0.302, 0.713, -0.353],
      [0.03, 0.68, -0.251, 0.647, -0.319], [0.034, 0.551, -0.247, 0.571, -0.321],
      [0.04, 0.433, -0.29, 0.465, -0.373], [0.049, 0.341, -0.334, 0.364, -0.445],
      [0.066, 0.295, -0.34, 0.259, -0.48], [0.094, 0.273, -0.315, 0.154, -0.49],
      [0.133, 0.264, -0.26, 0.065, -0.48], [0.178, 0.266, -0.17, -0.009, -0.427],
      [0.21, 0.275, -0.054, -0.079, -0.265], [0.219, 0.277, 0.08, -0.1, -0.055],
      [0.193, 0.267, 0.212, -0.063, 0.153], [0.118, 0.245, 0.34, 0.032, 0.336],
      [0.054, 0.209, 0.455, 0.119, 0.455], [0.021, 0.185, 0.49, 0.152, 0.49],
    ],
    neckBones: (_, y) => { const t = ease(0.2, 0.36, y), u = ease(0.4, 0.58, y), v = ease(0.62, 0.74, y); return v > 0 ? [B.throat, B.head, v] : u > 0 ? [B.nape, B.throat, u] : t > 0 && y > 0.28 ? [B.neck, B.nape, ease(0.28, 0.4, y)] : [B.body, B.neck, ease(0.16, 0.28, y)] },
    skin: d => {
      const neck = ease(0.27, 0.45, d.y), crown = ease(0.64, 0.8, d.y)
      d.size = lerp(d.size, 0.014 - 0.005 * crown, neck)
      ink(d, 0xf7f6f0); ink(d, 0xc1ccd3, ease(0.2, 0.04, d.y) * 0.46)
      ink(d, 0xb3a782, ease(0.065, -0.015, d.y) * 0.48)
      ink(d, 0xdfbc83, crown * (0.12 + 0.2 * ease(-0.37, -0.49, d.z)))
      // The black lores narrow to the inner corner of each eye, leaving the forehead white.
      const t = -d.z - 0.456
      if (t > 0 && d.y < 0.778 - t * 0.3 && d.y > 0.765 - t - 2.7 * Math.max(0, t - 0.005)) {
        ink(d, black); d.cover = bare; d.rough = 0.56
      }
    },
    bill: [
      [0, 0.736, -0.49, 0.021, 0.019, 0.025], [0, 0.72, -0.515, 0.019, 0.012, 0.018],
      [0, 0.699, -0.541, 0.0185, 0.008, 0.011], [0, 0.676, -0.57, 0.0195, 0.005, 0.007],
      [0, 0.661, -0.583, 0.011, 0.004, 0.004],
    ],
    billPaint: d => {
      const v = Math.abs(d.v), nostril = ease(0.09, 0.02, Math.abs(d.u - 0.417)) * ease(0.13, 0.03, Math.abs(v - 0.833))
      ink(d, 0xf1791f); ink(d, 0xf1906a, ease(0.44, 0.92, d.u))
      // The far bill has only three stations; keep the nail from darkening its entire outer half.
      const nail = ease(0.9, 0.98, d.u) * (near ? 1 : 0.4)
      ink(d, black, Math.max(ease(0.24, 0.14, d.u), nail, ease(0.47, 0.33, v), nostril))
      d.rough = 0.35
    },
    eye: { r: 0.009, iris: 0x4b3224 },
    wing: { ctrl: [
      [[0, 0.248, -0.25], [0.072, 0.243, -0.26], [0.134, 0.197, -0.268], [0.166, 0.104, -0.245], [0.14, 0.084, -0.232]],
      [[0, 0.264, -0.12], [0.095, 0.335, -0.1], [0.198, 0.25, -0.124], [0.222, 0.105, -0.119], [0.188, 0.066, -0.106]],
      [[0, 0.27, 0.055], [0.101, 0.366, 0.085], [0.217, 0.266, 0.072], [0.238, 0.111, 0.05], [0.188, 0.061, 0.06]],
      [[0, 0.253, 0.22], [0.1, 0.333, 0.236], [0.177, 0.245, 0.202], [0.195, 0.131, 0.195], [0.145, 0.083, 0.2]],
      [[0, 0.235, 0.34], [0.043, 0.238, 0.357], [0.092, 0.205, 0.34], [0.12, 0.142, 0.295], [0.105, 0.127, 0.293]],
    ], size: 0.025, tip: [0.02, 0.253, 0.56], tipLow: [0.068, 0.185, 0.49], n: 8, w: 0.037 },
    wingPaint: d => {
      ink(d, 0xfbfaf5); ink(d, 0xcbd1d7, ease(0.32, 0.09, d.y) * 0.52)
      ink(d, 0xe9e1d1, ease(0.14, 0.02, Math.abs(d.x)) * 0.6)
      d.rough = 0.79
    },
    quill: flight, tail: { root: [0, 0.17, 0.44], tip: [0, 0.215, 0.6], w: 0.075, n: 7, taper: 0.26, paint: flight },
    rig: swimRig(1.25, 0.33, { [B.neck]: [0, 0.2, -0.33], [B.nape]: [0, 0.36, -0.39], [B.throat]: [0, 0.56, -0.285], [B.head]: [0, 0.745, -0.35], [B.tail]: [0, 0.17, 0.44], [B.foldR]: [0.12, 0.2, -0.24] }),
  })
  // Rounded knob overhanging the orange bridge of the bill.
  m.flesh.limb([
    [0, 0.75, -0.489, 0.016, 0.011], [0, 0.755, -0.503, 0.021, 0.02],
    [0, 0.749, -0.516, 0.019, 0.018], [0, 0.735, -0.527, 0.008, 0.007],
  ], { n: 8, m: 12, k: 0, cap: [false, true], bone: B.head, paint: d => leg(d, black) })
  // Raised tertials curve over the folded primaries, parting at their tips.
  const n = near ? 10 : 4, rows = net([
    [[0.018, 0.26, 0.06], [0.056, 0.3, 0.04], [0.15, 0.317, 0.03], [0.202, 0.168, 0.02], [0.166, 0.124, 0.023]],
    [[0.021, 0.25, 0.18], [0.062, 0.356, 0.182], [0.163, 0.358, 0.159], [0.223, 0.191, 0.171], [0.172, 0.134, 0.17]],
    [[0.016, 0.236, 0.3], [0.056, 0.341, 0.304], [0.156, 0.335, 0.31], [0.187, 0.187, 0.305], [0.126, 0.139, 0.307]],
    [[0.012, 0.217, 0.412], [0.03, 0.282, 0.45], [0.093, 0.258, 0.49], [0.123, 0.183, 0.411], [0.068, 0.163, 0.39]],
  ], near ? 7 : 3, 2 * n)
  m.flesh.both(() => {
    for (let i = 0; i < n; i++) m.flesh.vane(rows.map((r, j) => {
      const a = r[2 * i], b = r[2 * i + 1], c = r[2 * i + 2], tip = (j / (rows.length - 1)) ** 8
      const w = 1.22 - (near ? 0.84 : 0.45) * tip, dx = c[0] - a[0], dy = c[1] - a[1]
      const ridge = 0.004 / Math.hypot(dx, dy)
      return [mix(b, a, w), [b[0] - dy * ridge, b[1] + dx * ridge, b[2] + tip * 0.012], mix(b, c, w)] as V3[]
    }), B.foldR, d => { flight(d); ink(d, 0xf6f5f0, 0.42); d.cover = vane; d.size = 0.43 / n })
  }, other)
  return m
}

/** Mallard: 0 drake, 1 duck. 2 is a coot. */
export function duck(q: number, who = 0): Made {
  const k = who === 2 ? 0.72 : who ? 0.94 : 1, coot = who === 2, hen = who === 1
  const profile: Profile = coot ? [
    [0.015, 0.238, -0.258, 0.208, -0.251], [0.022, 0.252, -0.248, 0.205, -0.244],
    [0.028, 0.262, -0.234, 0.203, -0.235], [0.033, 0.264, -0.207, 0.199, -0.221],
    [0.034, 0.247, -0.17, 0.19, -0.212], [0.031, 0.207, -0.149, 0.179, -0.206],
    [0.036, 0.171, -0.131, 0.148, -0.205], [0.052, 0.155, -0.114, 0.108, -0.215],
    [0.074, 0.15, -0.085, 0.064, -0.217], [0.098, 0.15, -0.047, 0.015, -0.198],
    [0.115, 0.149, 0.012, -0.026, -0.148], [0.117, 0.145, 0.074, -0.045, -0.05],
    [0.101, 0.127, 0.137, -0.035, 0.065], [0.067, 0.11, 0.182, -0.005, 0.164],
    [0.028, 0.083, 0.23, 0.03, 0.23], [0.011, 0.069, 0.244, 0.047, 0.244],
  ] : [
    [0.017, 0.247, -0.266, 0.216, -0.256], [0.024, 0.265, -0.254, 0.211, -0.248],
    [0.031, 0.277, -0.237, 0.207, -0.237], [0.037, 0.282, -0.211, 0.205, -0.222],
    [0.037, 0.27, -0.179, 0.199, -0.213], [0.033, 0.235, -0.157, 0.188, -0.207],
    [0.029, 0.194, -0.151, 0.167, -0.205], [0.0295, 0.185, -0.15, 0.158, -0.206],
    // Sample both edges of the white collar even in the distant mesh.
    [0.0305, 0.178, -0.149, 0.151, -0.207], [0.032, 0.171, -0.147, 0.144, -0.208],
    [0.035, 0.163, -0.143, 0.136, -0.21],
    [0.047, 0.147, -0.123, 0.106, -0.219], [0.065, 0.141, -0.094, 0.072, -0.224],
    [0.084, 0.14, -0.055, 0.03, -0.216], [0.1, 0.14, 0, -0.011, -0.18],
    [0.105, 0.135, 0.061, -0.035, -0.076], [0.097, 0.126, 0.121, -0.03, 0.053],
    [0.065, 0.118, 0.17, 0.012, 0.168], [0.026, 0.103, 0.234, 0.058, 0.234],
    [0.011, 0.093, 0.246, 0.073, 0.246],
  ]
  const bird = swimmer(q, {
    size: 0.014 * k, profile: scaleProfile(profile, k),
    neckBones: (_, y) => { const v = ease(0.17 * k, 0.215 * k, y); return v > 0 ? [B.neck, B.head, v] : [B.body, B.neck, ease(0.09 * k, 0.15 * k, y)] },
    // The bill points towards -z, so the last radius faces the forehead.
    bill: grow(k, coot ? [
      [0, 0.256, -0.23, 0.006, 0.006, 0.006], [0, 0.247, -0.25, 0.012, 0.008, 0.01],
      [0, 0.23, -0.263, 0.01, 0.012, 0.011], [0, 0.218, -0.285, 0.007, 0.007, 0.0065], [0, 0.21, -0.306, 0.002, 0.002, 0.002],
    ] : [
      [0, 0.231, -0.255, 0.016, 0.011, 0.018], [0, 0.225, -0.275, 0.014, 0.0075, 0.011],
      [0, 0.22, -0.295, 0.0145, 0.006, 0.007, 2.4], [0, 0.217, -0.314, 0.0165, 0.0045, 0.0055, 2.7],
      [0, 0.216, -0.324, 0.014, 0.0035, 0.0045, 2.5], [0, 0.215, -0.331, 0.005, 0.002, 0.003],
    ]),
    billPaint: d => {
      const v = Math.abs(d.v), x = Math.abs(d.x) / k
      if (coot) { ink(d, 0xf6f4ea); ink(d, 0xd9c2bc, ease(0.3, 0.6, d.u) * ease(0.9, 0.3, v)); return }
      ink(d, hen ? 0xe09249 : 0xe3bd39)
      ink(d, hen ? 0x8e4829 : 0xb17b28, ease(0.25, 0.49, v) * ease(0.64, 0.51, v))
      if (hen) ink(d, 0x413b30, ease(0.56, 0.8, v) * ease(0.84, 0.61, d.u))
      const nail = ease(0.88, 0.94, d.u) * ease(0.01, 0.005, x)
      const nostril = ease(0.08, 0, Math.abs(d.u - 1 / 3)) * ease(0.005, 0, Math.abs(x - 0.007)) * ease(0.6, 0.8, v)
      // The distant bill has just three sections; a full black tip would shade half of it.
      ink(d, 0x26221c, Math.max(nail * (q < 0.5 ? 0.3 : 1), nostril))
      d.rough = 0.36
    },
    skin: (d) => {
      const y = d.y / k, z = d.z / k, belly = Math.abs(d.v), station = d.u * (profile.length - 1)
      if (coot) {
        const head = ease(7.5, 5, station)
        ink(d, 0x383d43); ink(d, 0x20232b, ease(0.55, 0.18, belly)); ink(d, 0x111319, head)
        d.rough = 0.74 - head * 0.17
      } else if (hen) {
        d.cover = mottled
        ink(d, 0xb28c60); ink(d, 0x785337, ease(0.58, 0.25, belly)); ink(d, 0xd8b685, ease(0.62, 0.9, belly))
        const face = ease(10, 5, station), stripe = y - 0.25 + 0.25 * Math.abs(z + 0.237)
        ink(d, 0xd8b482, face); ink(d, 0xf3d9ad, face * ease(0.5, 0.9, belly))
        ink(d, 0x62402a, face * ease(0.26, 0.27, y))
        ink(d, 0xf6d8a4, face * ease(0.011, 0.003, Math.abs(stripe - 0.012)))
        ink(d, 0x412b20, face * ease(0.011, 0.003, Math.abs(stripe)))
      } else {
        ink(d, 0xc3c1b9); ink(d, 0x74695c, ease(0.5, 0.16, belly)); ink(d, 0xe1dfd7, ease(0.64, 0.91, belly))
        const breast = Math.max(ease(12, 9, station), ease(-0.094, -0.133, z - y * 0.13))
        ink(d, 0x713522, breast); ink(d, 0x50201a, breast * ease(0.09, 0.15, y))
        ink(d, 0x15191b, ease(0.121, 0.154, z + y * 0.23)); ink(d, 0xf2eee3, ease(0.2, 0.23, z))
        // Follow the neck sections so the ring slopes down to the throat and opens at the nape.
        const green = ease(8, 7.5, station), collar = ease(9, 8.5, station) * ease(0.08, 0.26, belly)
        ink(d, 0xfaf8ed, collar); ink(d, 0x0b3829, green)
        ink(d, 0x126040, green * ease(0.12, 0.44, belly) * ease(0.86, 0.5, belly))
        ink(d, 0x102723, green * ease(0.26, 0.28, y))
        d.sheen = green * 0.88; d.rough = 0.8 - green * 0.35
      }
      ink(d, coot ? 0x15191d : 0x635846, ease(0.02, -0.01, y) * 0.35)
    },
    wing: {
      ctrl: wide3(k, [
        [[0, 0.133, -0.11], [0.044, 0.131, -0.113], [0.071, 0.111, -0.115], [0.086, 0.081, -0.105]],
        [[0, 0.141, -0.02], [0.05, 0.144, -0.02], [0.094, 0.118, -0.03], [0.106, 0.068, coot ? 0 : -0.012]],
        [[0, 0.134, 0.08], [0.044, 0.137, 0.08], [0.084, 0.113, 0.08], [0.097, 0.073, coot ? 0.095 : 0.063]],
        [[0, 0.118, 0.17], [0.028, 0.121, 0.17], [0.052, 0.108, 0.17], [0.061, 0.085, coot ? 0.17 : 0.154]],
      ]).map(r => r.map((p): V3 => coot ? [p[0] * 1.1, p[1] + 0.007, p[2]] : p)),
      size: 0.014 * k, n: 6, w: 0.027 * k,
      bars: coot ? undefined : [
        [0.615, 0.64, 0.65, 1, 0xf3efe4], [0.64, 0.668, 0.65, 1, 0x1d1b24],
        [0.668, 0.817, 0.65, 1, 0x303d98, 0.56],
        [0.817, 0.844, 0.65, 1, 0x1c1c25], [0.844, 0.866, 0.65, 1, 0xf3efe4],
      ],
      tip: [0.006 * k, (coot ? 0.092 : 0.115) * k, 0.264 * k], tipLow: [0.034 * k, (coot ? 0.078 : 0.099) * k, 0.24 * k],
    },
    wingPaint: (d) => {
      const flank = ease(0.137, 0.084, d.y / k), edge = ease(0.68, 0.98, d.u)
      if (coot) { ink(d, 0x25282e); ink(d, 0x3c4047, flank * 0.65); ink(d, 0x17181c, edge); return }
      if (hen) { ink(d, 0x856041); ink(d, 0xc39c6c, flank); d.cover = mottled }
      else { ink(d, 0x76685a); ink(d, 0xb5b0a7, flank); ink(d, 0xcfcac0, ease(0.42, 0.8, d.u) * (1 - flank)) }
      ink(d, 0x493f3b, edge)
      if (q < 0.5) ink(d, 0x353d80, flank * ease(0.25, 0, Math.abs(d.u - 0.68)))
    },
    quill: (d, i) => {
      ink(d, coot ? 0x1a1c20 : hen ? 0x49382f : 0x383638)
      ink(d, coot ? 0x45464b : hen ? 0xc3a77f : 0xbcb8af, Math.abs(d.v) * (0.1 + 0.26 * i / 5))
      d.rough = 0.63
    },
    eye: { r: 0.0071 * k, iris: coot ? 0xd53723 : 0x684022 },
    tail: {
      root: [0, 0.085 * k, 0.215 * k], tip: [0, (coot ? 0.06 : 0.109) * k, (coot ? 0.28 : 0.307) * k], w: 0.0375 * k, n: 7, taper: 0.27,
      paint: (d, i) => {
        ink(d, coot ? 0x1e2025 : hen ? 0x745139 : 0xf3f0e5)
        if (hen) ink(d, 0xe3c494, Math.max(ease(0.84, 0.97, d.u), Math.abs(d.v) * 0.45))
        else if (!coot) ink(d, 0x1d2022, ease(0.68, 0.22, d.u) * ease(2.5, 0, Math.abs(i - 3)))
      },
    },
    rig: swimRig(0.55 * k, 0.15 * k, { [B.neck]: [0, 0.11 * k, -0.16 * k], [B.head]: [0, 0.2 * k, -0.19 * k], [B.tail]: [0, 0.085 * k, 0.21 * k], [B.foldR]: [0.06 * k, 0.1 * k, -0.1 * k] }),
  })
  // The drake's central black coverts curl back over the pale fan.
  if (who === 0) bird.flesh.both(() => {
    const curl = [[0.095, 0.215, 0.008], [0.109, 0.246, 0.009], [0.117, 0.264, 0.009], [0.13, 0.272, 0.008],
      [0.144, 0.267, 0.007], [0.148, 0.254, 0.006], [0.14, 0.244, 0.002]]
    const rows = curl.filter((_, i) => q >= 0.5 || i % 2 === 0).map(([y, z, w]) =>
      [1, 0, -1].map(e => [0.009 + w * e, y - e * w * 0.28, z + e * w * 0.22] as V3))
    bird.flesh.vane(rows, B.tail, d => { ink(d, 0x10181a); d.cover = vane; d.size = 0.016; d.rough = 0.46 })
  }, other)
  return bird
}

/** Cormorant, low in the water with its bill in the air. */
export const cormorant = (q: number): Made => swimmer(q, {
  size: 0.023, profile: [
    [0.012, 0.414, -0.375, 0.388, -0.375], [0.018, 0.422, -0.365, 0.382, -0.365],
    [0.023, 0.427, -0.352, 0.379, -0.352], [0.025, 0.43, -0.338, 0.376, -0.34],
    [0.026, 0.428, -0.314, 0.372, -0.328], [0.0245, 0.414, -0.29, 0.365, -0.319],
    [0.0225, 0.386, -0.272, 0.351, -0.312], [0.0215, 0.342, -0.259, 0.326, -0.305],
    [0.023, 0.268, -0.254, 0.273, -0.306], [0.029, 0.182, -0.272, 0.179, -0.338],
    [0.039, 0.137, -0.256, 0.126, -0.342], [0.052, 0.114, -0.218, 0.075, -0.329],
    [0.076, 0.105, -0.162, 0.023, -0.321], [0.099, 0.102, -0.09, -0.028, -0.302],
    [0.114, 0.101, -0.007, -0.067, -0.226], [0.112, 0.092, 0.091, -0.088, -0.08],
    [0.09, 0.08, 0.17, -0.071, 0.091], [0.055, 0.065, 0.24, -0.03, 0.234],
    [0.02, 0.045, 0.32, 0.01, 0.32], [0.009, 0.037, 0.332, 0.021, 0.332],
  ],
  neckBones: (_, y) => (y > 0.3 ? [B.nape, B.head, ease(0.32, 0.37, y)] : y > 0.17 ? [B.neck, B.nape, ease(0.17, 0.26, y)] : [B.body, B.neck, ease(0.07, 0.15, y)]),
  bill: [
    [0, 0.4, -0.368, 0.013, 0.013, 0.011], [0, 0.404, -0.385, 0.009, 0.0085, 0.008],
    [0, 0.41, -0.411, 0.0066, 0.0055, 0.006], [0, 0.415, -0.433, 0.0055, 0.004, 0.0055],
    [0, 0.416, -0.441, 0.0047, 0.0035, 0.006], [0, 0.414, -0.447, 0.003, 0.0025, 0.004],
    [0, 0.408, -0.448, 0.001, 0.001, 0.0015],
  ],
  billPaint: d => {
    const side = Math.abs(d.v)
    ink(d, 0xd6c6a2); ink(d, 0x918a78, ease(0.4, 0.6, side)); ink(d, 0x575955, ease(0.66, 1, side))
    ink(d, 0xe6a328, ease(-0.391, -0.373, d.z) * ease(0.87, 0.55, side))
    if (q >= 0.5) ink(d, 0x483e30, ease(0.13, 0, Math.abs(side - 0.5)) * ease(0.88, 0.75, d.u))
    ink(d, 0x635742, ease(0.78, 0.95, d.u)); d.rough = 0.36
  },
  skin: d => {
    const back = ease(0.83, 0.16, Math.abs(d.v)), neck = ease(0.08, 0.21, d.y)
    ink(d, 0x191c23); ink(d, 0x293440, back); ink(d, 0x17302e, neck * (0.25 + 0.75 * back))
    d.sheen = 0.06 + 0.16 * neck; d.rough = 0.55 - 0.11 * back
    if (d.y > 0.36) {
      // The white cheek cups the bare golden throat, following the slope of the gape.
      const h = d.y + (d.z + 0.37) * 0.22
      const cheek = ease(-0.309, -0.323, d.z) * ease(0.418, 0.41, h) * ease(0.364, 0.376, d.y)
      const throat = ease(-0.333, -0.345, d.z) * ease(0.41, 0.403, h) * ease(0.378, 0.387, h)
      ink(d, 0xe8e5d7, cheek); ink(d, 0xf2b432, throat); ink(d, 0xd67a19, throat * ease(0.401, 0.386, h))
      d.sheen *= 1 - cheek
      if (throat > 0.5) { d.cover = bare; d.rough = 0.52 }
    }
  },
  eye: { r: 0.0065, iris: 0x35b9a2 },
  wing: { ctrl: [
    [[0.015, 0.101, -0.19], [0.046, 0.096, -0.205], [0.076, 0.071, -0.202], [0.088, 0.034, -0.171]],
    [[0.012, 0.101, -0.09], [0.058, 0.099, -0.102], [0.099, 0.073, -0.097], [0.109, 0.019, -0.065]],
    [[0.01, 0.1, 0.017], [0.062, 0.098, 0.017], [0.106, 0.068, 0.023], [0.112, 0.016, 0.051]],
    [[0.009, 0.089, 0.113], [0.053, 0.086, 0.115], [0.09, 0.058, 0.12], [0.088, 0.021, 0.151]],
    [[0.008, 0.066, 0.224], [0.034, 0.067, 0.223], [0.058, 0.048, 0.224], [0.052, 0.029, 0.234]],
  ], size: 0.024, tip: [0.006, 0.052, 0.35], tipLow: [0.03, 0.036, 0.31], n: 8, w: 0.028 },
  wingPaint: d => {
    const bronze = ease(0, 0.24, d.u) * ease(0.96, 0.54, d.u) * ease(0.024, 0.078, d.y)
    ink(d, 0x25292e); ink(d, 0x514638, bronze)
    // Both rows of bronze coverts have black scalloped tips. The far wing is a single layer.
    if (q >= 0.5) {
      const tip = d.size < 0.03 ? 0.4 : d.size < 0.05 ? 0.65 : 1
      ink(d, 0x13181e, 0.38 * ease(tip - 0.14, tip, d.u))
    }
    d.sheen = 0.07; d.rough = 0.55 - 0.08 * bronze
  },
  quill: d => { ink(d, 0x30343a); ink(d, 0x14171d, Math.abs(d.v)); d.rough = 0.46 },
  tail: { root: [0, 0.035, 0.3], tip: [0, 0.03, 0.47], w: 0.039, n: 14, taper: 0.22,
    paint: d => { ink(d, 0x292e36); ink(d, 0x12161a, Math.abs(d.v)); d.rough = 0.47 } },
  rig: swimRig(0.9, 0.11, { [B.neck]: [0, 0.09, -0.27], [B.nape]: [0, 0.23, -0.29], [B.head]: [0, 0.37, -0.31], [B.tail]: [0, 0.03, 0.29], [B.foldR]: [0.06, 0.08, -0.18] }),
})
/** Brown pelican afloat, bill resting on the breast. */
export const pelican = (q: number): Made => {
  // Both jaws follow the same straight gape. On a limb pointing towards -z the first height faces down.
  const jaw = (reach: number, w: number, below: number, above: number): Ring => [0, 0.982 - reach, -reach, w, below, above, 2.5]
  const bird = swimmer(q, {
    size: 0.03, profile: [
      [0.023, 0.594, -0.416, 0.563, -0.387], [0.03, 0.615, -0.399, 0.565, -0.382],
      [0.035, 0.633, -0.374, 0.566, -0.364], [0.044, 0.646, -0.333, 0.556, -0.343],
      [0.046, 0.625, -0.276, 0.545, -0.328], [0.042, 0.573, -0.228, 0.527, -0.318],
      [0.042, 0.493, -0.212, 0.48, -0.309], [0.046, 0.388, -0.233, 0.413, -0.335],
      [0.052, 0.312, -0.264, 0.332, -0.382], [0.072, 0.281, -0.245, 0.24, -0.393],
      [0.099, 0.262, -0.217, 0.16, -0.396], [0.128, 0.258, -0.169, 0.074, -0.383],
      [0.154, 0.26, -0.09, 0.004, -0.31], [0.174, 0.26, 0.03, -0.05, -0.19],
      [0.169, 0.246, 0.13, -0.06, -0.055], [0.149, 0.233, 0.215, -0.042, 0.106],
      [0.1, 0.215, 0.286, 0.042, 0.28], [0.04, 0.18, 0.38, 0.11, 0.38],
      [0.016, 0.16, 0.399, 0.132, 0.399],
    ],
    neckBones: (_, y, z) => {
      // Carry the cheek under the bill with the head, even when turning back to preen.
      if (y > 0.5) return [B.nape, B.head, ease(0.5, 0.57 - 0.025 * ease(-0.308, -0.34, z), y)]
      return y > 0.3 ? [B.neck, B.nape, ease(0.3, 0.45, y)] : [B.body, B.neck, ease(0.18, 0.28, y)]
    },
    bill: [
      jaw(0.393, 0.026, 0.005, 0.019), jaw(0.426, 0.025, 0.004, 0.015), jaw(0.5, 0.022, 0.003, 0.011),
      jaw(0.583, 0.02, 0.003, 0.009), jaw(0.632, 0.017, 0.004, 0.009), [0, 0.335, -0.644, 0.011, 0.005, 0.008],
      q < 0.5 ? jaw(0.648, 0.009, 0.007, 0.006) : [0, 0.316, -0.644, 0.004, 0.002, 0.004],
    ],
    billPaint: d => {
      const v = Math.abs(d.v)
      ink(d, 0xb8bec0); ink(d, 0xe9d8b7, ease(0.74, 0.98, v)); ink(d, 0xd89680, ease(0.68, 0.5, v))
      ink(d, 0x503b3c, ease(0.5, 0.32, v)); ink(d, 0xf0af45, ease(0.8, 0.94, d.u)); ink(d, 0xb3552e, ease(0.94, 1, d.u))
    },
    skin: d => {
      const v = Math.abs(d.v), i = d.u * 18
      ink(d, 0x584940); ink(d, 0x908b82, ease(0.56, 0.22, v)); ink(d, 0x332f2c, ease(0.12, 0.01, d.y))
      // Adult in breeding plumage: white stripes follow the sides of the chestnut nape down to a buff bib.
      ink(d, 0xf6f1df, ease(9, 8.25, i - v * 0.65))
      ink(d, 0x672f1e, ease(3.85, 4.55, i) * ease(9.4, 8.3, i) * ease(0.64, 0.52, v))
      ink(d, 0x453731, ease(0.76, 0.9, v) * ease(3.5, 4.6, i) * ease(8.2, 7.4, i))
      ink(d, 0xe7be70, ease(0.55, 0.9, v) * ease(7.5, 8.35, i) * ease(9.85, 9.1, i))
      ink(d, 0xf1cd73, ease(0.607, 0.632, d.y))
      const lore = ease(-0.351, -0.368, d.z) * ease(0.625, 0.614, d.y) * ease(0.56, 0.58, d.y)
      ink(d, 0x364049, lore); d.rough = 0.8 - 0.28 * lore
    },
    eye: { r: 0.0095, iris: 0xd0e0df },
    wing: {
      ctrl: [
        [[0.02, 0.256, -0.185], [0.087, 0.218, -0.223], [0.129, 0.165, -0.24], [0.139, 0.12, -0.216], [0.13, 0.086, -0.19]],
        [[0.019, 0.263, -0.052], [0.098, 0.249, -0.063], [0.161, 0.207, -0.065], [0.179, 0.133, -0.063], [0.166, 0.077, -0.032]],
        [[0.015, 0.256, 0.11], [0.1, 0.236, 0.1], [0.157, 0.19, 0.112], [0.168, 0.13, 0.128], [0.143, 0.088, 0.147]],
        [[0.014, 0.225, 0.269], [0.068, 0.21, 0.27], [0.104, 0.169, 0.284], [0.099, 0.129, 0.296], [0.08, 0.12, 0.298]],
      ], size: 0.029, tip: [0.018, 0.194, 0.447], tipLow: [0.047, 0.155, 0.39], n: 7, w: 0.046,
    },
    wingPaint: d => {
      d.cover = mottled
      // Fan the pale edges back from the shoulder instead of lining them up across the wing.
      const mantle = ease(0.115, 0.25, d.y)
      d.size *= 0.91 + 0.2 * mantle
      ink(d, 0x918579); ink(d, 0xb6b8b3, mantle * ease(0.07, 0.44, d.u))
      ink(d, 0x605850, Math.max(ease(0.62, 1, d.u), ease(0.15, 0.085, d.y)))
    },
    quill: d => { ink(d, 0x383432); ink(d, 0x81796f, ease(0.76, 0.16, d.u) * (0.35 + 0.45 * Math.abs(d.v))) },
    tail: { root: [0, 0.15, 0.36], tip: [0, 0.17, 0.48], w: 0.065, n: 7, paint: d => { ink(d, 0x504943); ink(d, 0x847b70, ease(0.89, 1, d.u) * 0.65) } },
    rig: swimRig(1.15, 0.27, { [B.neck]: [0, 0.22, -0.3], [B.nape]: [0, 0.42, -0.28], [B.head]: [0, 0.57, -0.31], [B.tail]: [0, 0.15, 0.36], [B.foldR]: [0.1, 0.2, -0.2] }),
  })
  // The slack pouch hangs deepest at the throat, tapering away short of the hooked nail.
  bird.flesh.limb([
    jaw(0.378, 0.021, 0.066, 0.002), jaw(0.425, 0.026, 0.089, 0.002), jaw(0.465, 0.026, 0.085, 0.002),
    jaw(0.533, 0.021, 0.052, 0.002), jaw(0.596, 0.018, 0.018, 0.002), jaw(0.632, 0.011, 0.007, 0.002),
  ], {
    n: 16, m: 16, k: 0, cap: [true, true], bone: B.head, paint: d => {
      const v = Math.abs(d.v)
      d.cover = bare; d.size = 0.012; d.rough = 0.62
      ink(d, 0x595158); ink(d, 0xb44137, ease(0.52, 0.13, d.u + 0.24 * v))
      ink(d, 0x392e32, ease(0.31, 0.5, v)); ink(d, 0xbe835e, ease(0.8, 0.98, d.u))
    },
  })
  return bird
}
/** Grey heron, waiting at the water's edge. */
export function heron(q: number): Made {
  const f = new Flesh(q), near = q >= 0.5
  const rows: Profile = [
    [0.012, 0.899, -0.233, 0.877, -0.228], [0.018, 0.908, -0.22, 0.874, -0.216],
    [0.024, 0.916, -0.201, 0.873, -0.202], [0.026, 0.9195, -0.172, 0.871, -0.18],
    [0.023, 0.911, -0.137, 0.868, -0.161], [0.021, 0.89, -0.109, 0.857, -0.147],
    [0.0195, 0.85, -0.091, 0.837, -0.135], [0.02, 0.797, -0.091, 0.81, -0.135],
    [0.022, 0.74, -0.124, 0.759, -0.166], [0.026, 0.679, -0.154, 0.695, -0.206],
    [0.035, 0.647, -0.135, 0.618, -0.212], [0.05, 0.634, -0.095, 0.546, -0.191],
    [0.066, 0.623, -0.052, 0.488, -0.137], [0.078, 0.603, 0.018, 0.451, -0.068],
    [0.079, 0.567, 0.086, 0.429, 0.026], [0.064, 0.528, 0.159, 0.417, 0.128],
    [0.037, 0.475, 0.228, 0.413, 0.215],
    [0.014, 0.438, 0.27, 0.411, 0.267], [0.006, 0.429, 0.281, 0.417, 0.28],
  ]
  const hold: Hold = (_, y, z) => {
    // Keep the entire cheek and chin rigid where they meet the bill.
    if (y > 0.82) return [B.nape, B.head, Math.max(ease(0.82, 0.88, y), ease(-0.143, -0.176, z))]
    if (y > 0.68) return [B.neck, B.nape, ease(0.68, 0.78, y)]
    return [B.body, B.neck, ease(0.57, 0.66, y) * ease(-0.02, -0.14, z)]
  }
  f.profile(rows, {
    bone: hold,
    paint: d => {
      const i = d.u * (rows.length - 1), v = Math.abs(d.v)
      d.size = lerp(0.008, 0.022, ease(4, 12, i))
      ink(d, 0x909eaa); ink(d, 0xe4e5e1, ease(0.48, 0.82, v)); ink(d, 0xc3c9c9, ease(12, 7, i))
      ink(d, 0xf8f6ef, Math.max(ease(6, 4, i), ease(0.5, 0.82, v) * ease(14, 10, i)))
      if (i < 6) {
        // The black brows meet behind the white crown and run into the plumes.
        const sweep = ease(2, 4.2, i)
        ink(d, 0xc8be77, ease(2.15, 1.55, i) * ease(0.21, 0.04, Math.abs(v - 0.46)))
        ink(d, 0x171e26, ease(1.2, 2, i) * ease(5.8, 4.5, i) * ease(0.12, 0.22, v + sweep * 0.23) * ease(0.42, 0.32, v - sweep * 0.12))
      } else if (i < 11) {
        // Two broken files of lanceolate markings on each side of the white throat.
        const inner = ease(0.09, 0.01, Math.abs(v - 0.92)) * ease(-0.7, 0.1, Math.cos((i - 6.7) * 5.2))
        const outer = ease(0.1, 0.01, Math.abs(v - 0.75)) * ease(-0.4, 0.3, Math.cos((i - 7.5) * 4.5))
        ink(d, 0x293139, Math.max(inner, outer) * ease(6, 6.7, i) * ease(11, 9.5, i))
      } else ink(d, 0x222b35, ease(10.6, 11.6, i) * ease(14, 12.5, i) * ease(0.44, 0.56, v) * ease(0.8, 0.68, v))
    },
  })
  // The bill runs towards -z, so v = 0 is the underside and |v| = 1 the ridge.
  f.limb([
    [0, 0.891, -0.216, 0.0175, 0.009, 0.011, 1.6], [0, 0.887, -0.237, 0.011, 0.01, 0.011, 1.55],
    [0, 0.879, -0.285, 0.0058, 0.0068, 0.0073, 1.45], [0, 0.868, -0.3454, 0.0007, 0.0007, 0.0008, 1.5],
  ], {
    n: 8, m: near ? 16 : 11, at: [0, 0.15, 0.19, 0.23, 0.27, 0.6, 1], bone: B.head, k: 0,
    paint: d => {
      const v = Math.abs(d.v)
      d.cover = bare; d.rough = 0.37
      ink(d, 0xf2bd57); ink(d, 0xd89036, ease(0.12, 0.65, v)); ink(d, 0x736047, ease(0.65, 1, v) * ease(-0.33, -0.25, d.z))
      if (near && (v === 0.5 || (v === 0.75 && d.z < -0.239 && d.z > -0.248))) ink(d, 0x563d2a)
      ink(d, 0x967243, ease(-0.335, -0.346, d.z))
    },
  })
  birdEye(f, rows, 0.0064, 0xf1d04e)
  // The black nape plumes taper together, with the longer one hanging lower.
  for (const side of [-1, 1]) {
    const length = side > 0 ? 0.14 : 0.122
    f.vane(steps(near ? 5 : 2).map(t => [1, 0, -1].map(e => {
      const w = side * e * (0.006 * (1 - t * t) + 0.0004)
      return [side * (0.015 - 0.009 * t + w), 0.906 - 0.009 * t - length * 0.35 * t * t - w * 0.7, -0.154 + length * t] as V3
    })), B.head, d => { d.cover = vane; d.size = 0.012; ink(d, 0x171e26) })
  }
  tail(f, [0, 0.43, 0.25], [0, 0.398, 0.36], { w: 0.03, n: 5, paint: d => { ink(d, 0x71818e); ink(d, 0x495766, 0.8 * d.u) } })
  f.both(() => {
    folded(f, {
      ctrl: [
        [[0.019, 0.632, -0.09], [0.066, 0.593, -0.101], [0.071, 0.531, -0.093]],
        [[0.015, 0.611, 0], [0.085, 0.558, -0.005], [0.078, 0.474, 0.022]],
        [[0.014, 0.561, 0.11], [0.075, 0.512, 0.115], [0.066, 0.439, 0.125]],
        [[0.01, 0.48, 0.227], [0.039, 0.451, 0.237], [0.047, 0.424, 0.193]],
      ], size: 0.019,
      paint: d => {
        const height = d.y + 0.43 * d.z
        ink(d, 0x8595a3); ink(d, 0xb1bdc5, ease(0.54, 0.6, height)); ink(d, 0x53616e, ease(0.56, 0.5, height) * ease(0.4, 0.92, d.u))
        ink(d, 0x4c5a68, ease(0.66, 1, d.u))
        ink(d, 0x1d2630, ease(-0.012, -0.072, d.z) * ease(0.56, 0.52, height))
      },
      quill: (d, i) => {
        ink(d, 0x242c35); ink(d, 0x53606c, 0.1 * i + 0.18 * Math.abs(d.v))
        ink(d, 0x5b6976, ease(0.29, 0.191, d.z) * 0.85)
      },
      tip: [0.006, 0.41, 0.349], tipLow: [0.03, 0.397, 0.328], n: 6, w: 0.036,
    })
    if (near) {
      // Loose breast plumes ride the flexible neck; the silver scapulars follow the wing.
      const plume: Paint = d => { d.cover = vane; ink(d, 0xf5f2e9); ink(d, 0xa2adb7, ease(-0.15, -0.07, d.z) * (1 - 0.42 * d.u)) }
      const taper = [0.65, 1, 0.85, 0.53, 0.06]
      f.blade([0.007, 0.647, -0.207], [0.012, 0.49, -0.224], 0.021, [0.1, 0, -1], hold, plume, -0.36, taper)
      f.blade([0.019, 0.641, -0.197], [0.039, 0.503, -0.215], 0.022, [0.3, 0, -1], hold, plume, -0.36, taper)
      f.blade([0.027, 0.622, -0.186], [0.059, 0.522, -0.196], 0.019, [0.4, 0, -1], hold, plume, -0.32, taper)
      f.blade([0.042, 0.609, -0.072], [0.105, 0.568, 0.128], 0.026, [0.68, 0.75, 0], B.foldR, plume, -0.25, taper)
      f.blade([0.059, 0.594, -0.073], [0.123, 0.54, 0.114], 0.023, [0.86, 0.5, 0], B.foldR, plume, -0.27, taper)
    }
    f.limb([[0.038, 0.49, 0.03, 0.028, 0.034], [0.04, 0.413, 0.032, 0.02, 0.026], [0.038, 0.361, 0.037, 0.008, 0.011]], {
      n: 7, m: 10, bone: B.legs, k: 0, paint: d => { d.size = 0.014; ink(d, 0xabb5bd); ink(d, 0xe7e6dd, ease(0.35, 0.82, Math.abs(d.v))) },
    })
    const shin: Paint = d => {
      leg(d, 0x99894e); ink(d, 0xc3aa63, ease(0.38, 0.95, Math.abs(d.v)))
      ink(d, 0x615e42, ease(0.023, 0.006, Math.abs(d.y - 0.24)))
    }
    f.limb([[0.038, 0.372, 0.036, 0.007, 0.008], [0.038, 0.266, 0.043, 0.006, 0.0065], [0.038, 0.24, 0.045, 0.009, 0.011]],
      { n: 5, m: 8, at: [0, 0.42, 0.79, 0.94, 1], k: 0, bone: B.legs, paint: shin })
    f.limb([[0.038, 0.243, 0.045, 0.009, 0.011], [0.038, 0.223, 0.043, 0.006, 0.007], [0.038, 0.093, 0.034, 0.005, 0.0057], [0.038, 0.021, 0.031, 0.006, 0.006], [0.038, 0.006, 0.03, 0.008, 0.009]],
      { n: 6, m: 8, at: [0, 0.08, 0.36, 0.67, 0.94, 1], k: 0, bone: B.legs + 1, paint: shin })
    // Narrow, unwebbed toes spread over the mud. The hallux points aft.
    const toe: Paint = d => { leg(d, 0x938250); ink(d, 0x484338, ease(0.64, 0.86, d.u)) }
    for (const [x, z] of [[-0.034, -0.073], [0.002, -0.098], [0.052, -0.076], [-0.012, 0.046]]) {
      if (near) f.limb([
        [0.038, 0.006, 0.03, 0.0044, 0.0042], [0.038 + x * 0.67, 0.003, 0.03 + z * 0.67, 0.0028, 0.0028],
        [0.038 + x * 0.87, 0.0037, 0.03 + z * 0.87, 0.0023, 0.0026], [0.038 + x, 0.0007, 0.03 + z, 0.0006, 0.0006],
      ], { at: [0, 0.46, 0.74, 0.9, 1], m: 5, bone: B.legs + 2, paint: toe, k: 0 })
      else f.sheet([[[0.034, 0.006, 0.03], [0.042, 0.006, 0.03]], [[0.037 + x, 0.001, 0.03 + z], [0.039 + x, 0.001, 0.03 + z]]], B.legs + 2, toe)
    }
  }, other)
  return { flesh: f, rig: { kind: 'bird', long: 0.72, high: 0.62, span: 0, legs: [{ x: 0.038, at: [[0.46, 0.03], [0.24, 0.045], [0, 0.03], [0, 0.03]], bend: -1 }], at: { [B.body]: [0, 0.5, 0.02], [B.neck]: [0, 0.6, -0.14], [B.nape]: [0, 0.74, -0.15], [B.head]: [0, 0.87, -0.14], [B.tail]: [0, 0.43, 0.25], [B.foldR]: [0.05, 0.58, -0.08] } } }
}
