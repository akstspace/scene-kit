import { COVER, Flesh, dist, ease, flow, ink, type Hold, type Paint, type Ring, type V3 } from './flesh'
import type { Leg, Made } from './birds'
import { B, CAT_EYE, other } from './skin'

const { fur, bare } = COVER
interface Limb4 { /** From the shoulder or hip down to the toes */ rings: Ring[]; /** Hip, first joint, second joint, sole: height and place along the body */ at: [y: number, z: number][]; n?: number; m?: number; flex?: number }
interface Beast {
  /** Breast to rump */ trunk: Ring[]; /** Nose over the skull into the breast */ head: Ring[]; tail: Ring[]
  front: Limb4; hind: Limb4
  /** Length of the hair strokes */ hair: number; skin: Paint; /** Blend between limbs */ k: number
  /** Pivots: middle of the back, base of the neck, back of the skull */ pivots: { chest: V3; neck: V3; head: V3 }
  eye?: { at: V3; r: number; iris: number }; nose: { at: V3; r: [number, number, number]; color: number }
  hoof?: number; tailBare?: number; neckAt: [number, number]
  curlTail?: boolean
  extra?: (f: Flesh, near: boolean) => void
  long: number; high: number; n?: [number, number, number]
}

/** How far along a limb the place closest to a joint is, 0..1 */
function along(rings: Ring[], y: number, z: number) {
  const c = flow(rings, 40), x = rings[0][0]
  let best = 0, d = 1e9
  c.forEach((q, i) => { const e = dist([x, q[1], q[2]], [x, y, z]); if (e < d) { d = e; best = i / 39 } })
  return best
}

function beast(q: number, o: Beast): Made {
  const f = new Flesh(q), near = q >= 0.5, coat: Paint = (d) => { d.cover = fur; d.size = o.hair; d.rough = 0.85; o.skin(d) }, [nt, nh, nl] = o.n ?? [16, 16, 13], z0 = o.pivots.chest[2]
  f.limb(o.trunk, { n: nt, m: 18, bone: (_, y, z) => [B.body, B.chest, ease(z0 + 0.12 * o.long, z0 - 0.12 * o.long, z)], paint: coat, k: o.k, whole: true })
  f.limb(o.head, { n: nh, m: 16, paint: coat, k: o.k, bone: (_x, _y, _z, u) => { const [a, b] = o.neckAt; return u < (a + b) / 2 ? [B.neck, B.head, ease(b, a, u)] : [B.neck, B.chest, ease(b, 1, u)] } })
  // Keep the mobile root buried in the rump. Knitting pulls its underside out onto the
  // stationary flank, leaving a triangular fold when the tail swings up.
  f.limb(o.tail, { n: o.curlTail ? 23 : 11, m: o.curlTail ? 12 : 8, paint: (d) => { coat(d); if (o.tailBare !== undefined) ink(d, o.tailBare) }, k: o.curlTail ? 0 : o.k * 0.5, bone: (_x, _y, _z, u) => (u < 0.08 ? [B.body, B.tail, u / 0.08] : u < 0.5 ? [B.tail, B.tail2, ease(0.25, 0.42, u)] : [B.tail2, B.tail3, ease(0.58, 0.75, u)]) })
  if (o.eye) f.eye(o.eye.at, o.eye.r, [1, 0.15, -0.55], B.head, o.eye.iris)
  const [nx, ny, nz] = o.nose.at
  f.limb([[nx, ny, nz - o.nose.r[2], o.nose.r[0] * 0.5, o.nose.r[1] * 0.5], [nx, ny, nz, o.nose.r[0], o.nose.r[1]], [nx, ny, nz + o.nose.r[2] * 1.4, o.nose.r[0] * 0.9, o.nose.r[1] * 0.9]], { n: 4, m: 8, bone: B.head, k: 0, paint: (d) => { ink(d, o.nose.color); d.cover = bare; d.rough = 0.35; d.size = 0.01 } })
  const legs: Leg[] = []
  ;[o.front, o.hind].forEach((l, i) => {
    const bone = B.legs + i * 6, ub = along(l.rings, ...l.at[1]), uc = along(l.rings, ...l.at[2]), hold: Hold = (_x, _y, _z, u) => {
      // Keep the outside of a heavy haunch with the barrel for longer.
      // Ease into the moving thigh before the knee blend begins.
      const heavy = i && l.flex
      if (u < ub - 0.09) return [i ? B.body : B.chest, bone, ease(heavy ? .095 : .02, heavy ? ub - .09 : Math.min(.24, ub - .09), u)]
      return u < (ub + uc) / 2 ? [bone, bone + 1, ease(ub - 0.08, ub + 0.08, u)] : [bone + 1, bone + 2, ease(uc - 0.06, uc + 0.06, u)]
    }
    f.both(() => {
      f.limb(l.rings, { n: l.n ?? nl, m: l.m ?? 10, bone: hold, k: o.k, whole: near, paint: (d) => { coat(d); if (o.hoof && d.y < o.hoof) { ink(d, 0x2b2520); d.cover = bare; d.rough = 0.5 } }, cap: [false, true] })
    }, (b) => (b === bone || b === bone + 1 || b === bone + 2 ? b + 3 : other(b >= B.legs ? 0 : b)))
    for (const s of [1, -1]) legs.push({ x: l.rings[l.rings.length - 1][0] * s, at: l.at, bend: 1, flex: l.flex })
  })
  o.extra?.(f, near)
  const t = o.tail, c = flow(t, 4, [0, o.curlTail ? 1 / 3 : 0.5, 2 / 3, 1]), p = o.pivots
  return { flesh: f, rig: { kind: 'beast', curlTail: o.curlTail, legs, long: o.long, high: o.high, span: 0, at: { [B.body]: [0, p.chest[1], o.hind.at[0][1]], [B.chest]: p.chest, [B.neck]: p.neck, [B.head]: p.head, [B.tail]: [0, t[0][1], t[0][2]], [B.tail2]: [0, c[1][1], c[1][2]], [B.tail3]: [0, c[2][1], c[2][2]] } } }
}
/** Pointed or hanging ear: a shell with a pale inside. */
function ear(f: Flesh, root: [V3, V3], tip: V3, cup: V3, skin: Paint, inside: number) {
  const row = (t: number) => { const a = root[0].map((v, k) => v + (tip[k] - v) * t) as V3, b = root[1].map((v, k) => v + (tip[k] - v) * t) as V3, w = (1 - t) ** 0.7; return [0, 0.5, 1].map((s) => a.map((v, k) => v + (b[k] - v) * s + cup[k] * Math.sin(s * Math.PI) * w) as V3) }
  f.both(() => { const r = [0, 0.3, 0.6, 0.85, 1].map(row); f.sheet(r, B.head, (d) => { d.cover = fur; d.size = 0.02; skin(d) }); f.sheet(r.map((l) => l.map((p) => p.map((v, k) => v + cup[k] * 0.25 - 0) as V3)), B.head, (d) => { ink(d, inside); d.cover = bare; d.rough = 0.8; d.size = 0.02 }) }, other)
}

/** Refine the four facets between the temples. Match the coarse facets at the edges,
 * with the lower transition below the tabby fork, on the bridge of the nose. */
function catBrow(f: Flesh, head: Ring[], count: number, skin: Paint) {
  const cuts = flow(head, count)
  const rows = cuts.slice(0, 16).map(([, y, z, width, height], i) => {
    const a = cuts[Math.max(0, i - 1)], b = cuts[i + 1], dz = b[2] - a[2], dy = b[1] - a[1]
    const length = Math.hypot(dy, dz)
    return Array.from({ length: 17 }, (_, j): V3 => {
      const angle = (j - 8) * Math.PI / 32
      const blend = ease(0, 3, i) * ease(15, 11, i) * ease(8, 5, Math.abs(j - 8))
      const chord = Math.cos(Math.PI / 16) / Math.cos((j % 4 - 2) * Math.PI / 32)
      const radius = chord + blend * (1 - chord), lift = 0.00045 * blend - 0.0002
      const h = (height * radius + lift) * Math.cos(angle)
      return [(width * radius + lift) * Math.sin(angle), y + h * dz / length,
        z - h * dy / length - lift * ease(-0.2, -0.231, z)]
    })
  })
  f.sheet(rows, B.head, d => { skin(d); d.cover = fur; d.size = 0.007; d.rough = 0.85 }, true)
}

/** A rounded lower lid and a slightly hooded upper lid. Coordinates in mm on the right cheek. */
function catEye(f: Flesh, near: boolean, iris: number, skin: Paint, highlight: number) {
  const steps = near ? 14 : 4
  const row = (v: number, spread = 0, depth = 0) => Array.from({ length: steps + 1 }, (_, i): V3 => {
    const u = Math.sin(Math.PI * (i / steps - 0.5)), arch = Math.sqrt(1 - u * u)
    const x = u * (10 + spread), arc = v > 0 ? (6.65 - 0.65 * u) * arch ** 1.16 : (6.8 + 0.3 * u) * arch
    const h = v * (0.24 + arc + spread * (0.32 + 0.68 * arch))
    return [(26 + x) / 1000, (253 + 0.12 * x + h) / 1000,
      (-240.3 + 0.59 * x + 0.42 * h + 1.6 * u * u - 3.6 * arch ** 2 * (1 - v * v) + depth) / 1000]
  })
  f.sheet((near ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1]).map(v => row(v)), B.head, d => {
    ink(d, iris); d.cover = CAT_EYE; d.rough = 0.1
  }, true)
  // The outer fold needs to reach further into the coarser planes of the distant skull.
  const lids = [-1, 1].map(v => near
    ? [row(v), row(v, 0.46, 0.04), row(v, 1.8, 0.62), row(v, 4.5, 2.25), row(v, 8, 8)]
    : [row(v), row(v, 2.6, 0.9), row(v, 7, 19)])
  const edge: Paint = d => {
    // Let the cheek and brow markings cross the socket, leaving only a fine dark margin.
    skin(d); d.cover = fur; d.size = 0.005; d.rough = 0.92
    const corner = ease(0.032, 0.037, Math.abs(d.x))
    ink(d, highlight, (1 - corner) * ease(0.253, 0.247, d.y) * 0.28)
    ink(d, 0x261d19, Math.max(0.66 * corner * (1 - d.u), ease(0.44, 0.12, d.u)))
  }
  f.sheet(lids[0], B.head, edge)
  f.sheet(lids[1], B.head, edge, true)
  for (const j of [0, steps]) f.sheet(lids[0].map((r, i) => [r[j], lids[1][i][j]]), B.head, edge, j === 0)
}

/** The inner bowl and convex back share a rim, narrowing to a rounded tip. */
function catEar(f: Flesh, near: boolean, main: number, stripe: number) {
  // height, centre, half width, depth along the rim, thickness scale (mm)
  const sections = [[253, 29, 17, -200, 1], [270, 34, 21, -203, 1], [279, 36, 22.5, -205, 1],
    [286, 37, 22, -206, 0.94], [294, 39, 19.5, -205, 0.87], [303, 41, 15, -201, 0.74],
    [312, 44, 10, -196, 0.5], [318, 46, 5.6, -192, 0.29], [321, 47, 1.7, -190, 0]]
  const cols = near ? 12 : 4
  for (const front of [true, false]) {
    const rows = sections.filter((_, i) => near || i % 2 === 0).map(([y, x, w, z, scale]) =>
      Array.from({ length: cols + 1 }, (_, i): V3 => {
        // Roll the inner rim forward, with a small fold at the base of the outer margin.
        const u = Math.sin(Math.PI * (i / cols - 0.5)), bow = Math.sqrt(1 - u * u)
        const fold = ease(0.56, 1, u) * ease(10, 0, Math.abs(y - 286))
        const depth = front ? 21 * bow ** 3 - 10 * bow + 3 * u * bow : 18 * bow
        return [(x + u * w - 2.3 * fold) / 1000, (y - u * w * 0.36 - 2.8 * fold) / 1000,
          (z + u * w * 0.47 + depth * scale - 4.2 * fold) / 1000]
      }))
    f.sheet(rows, B.head, d => {
      d.cover = fur; d.size = 0.006
      ink(d, main); ink(d, stripe, 0.84 * ease(0.52, 1, d.u))
      if (front) {
        const rim = Math.abs(d.v), inside = ease(0.81, 0.46, rim) * ease(0.1, 0.3, d.u) * ease(0.94, 0.68, d.u)
        ink(d, 0x633f38, inside)
        ink(d, 0xd5988a, inside * ease(0.39, 0.72, d.u + rim * 0.2))
        const fringe = ease(0.37, 0.69, rim) * ease(1, 0.76, rim) * ease(0.87, 0.38, d.u)
        d.size += 0.0025 * fringe
        ink(d, 0xe7d2b6, 0.58 * fringe)
      }
    }, front)
  }
}

/** Continuous lip and whisker pad, tucked under the bridge and into the cheek. */
function catMuzzle(f: Flesh, pale: number, main: number, nose: number) {
  // Centre height, projection, half width and fullness beside the philtrum (mm).
  const rows = [[205, -222, 14, 0], [213, -245, 20, 1], [219, -250, 24, 3], [220, -249.5, 25, 3.5],
    [221, -251.5, 27, 4.5], [225, -253.5, 30, 7], [228, -254, 32, 8], [231, -254.5, 32, 7.5],
    [234, -255, 31, 6], [238, -255, 29, 3.5], [243, -252, 25, 1], [249, -244, 21, 0]]
  const pad = rows.map(([y, z, width, fullness]) =>
    [0, 0.035, 0.095, 0.17, 0.24, 0.31, 0.38, 0.45, 0.52, 0.59, 0.66, 0.73, 0.8, 0.9, 1].map((u): V3 => {
      const bulge = fullness * Math.sin(Math.PI * u)
      return [width * u / 1000, (y + u * u * 3 - 0.46 * bulge) / 1000, (z + 23 * u ** 3 - bulge) / 1000]
    }))
  // Bind the whiskers to staggered follicles on the two lobes, from the shorter lower row up.
  const whiskers = [[5, 6, 54, 197, -251], [5, 9, 63, 206, -243], [6, 5, 76, 213, -256],
    [6, 8, 77.75, 222, -247], [7, 6, 75, 232, -253], [7, 9, 71, 241, -242], [8, 7, 61, 249, -246]]
  f.sheet(pad, B.head, d => {
    const x = Math.abs(d.x)
    d.cover = fur; d.size = 0.004; ink(d, pale)
    ink(d, main, Math.max(ease(0.014, 0.026, x), ease(0.233, 0.247, d.y)))
    if (d.u === 3 / (rows.length - 1) || (x < 0.001 && d.y > 0.22 && d.y < 0.233)) ink(d, 0x49332f, ease(0.021, 0.012, x))
    if (whiskers.some(([r, c]) => pad[r][c][0] === x && pad[r][c][1] === d.y)) ink(d, 0x594138, 0.68)
  }, true)
  // The nasal plane tapers into the cleft. Fold its outer edge back around each nostril.
  const plane = [[229, -254, 2], [231, -258.5, 4], [233, -261, 6.6], [235, -261, 7], [237.5, -258, 6.8], [239, -251, 6]]
  f.sheet(plane.map(([y, z, w]) => [0, 0.36, 0.62, 0.83, 1].map((u): V3 =>
    [u * w / 1000, (y + u * u) / 1000, (z + 5.2 * u ** 5) / 1000])), B.head, d => {
    d.cover = bare; d.rough = 0.36; d.size = 0.01; ink(d, nose)
    if (d.u === 0.4 || d.u === 0.6) ink(d, 0x251916, ease(0.002, 0.004, Math.abs(d.x)))
  }, true)
  for (const [row, col, x, y, z] of whiskers) {
    const root = pad[row][col]
    f.sheet([0, 0.09, 0.22, 0.4, 0.61, 0.82, 1].map(t => [-1, 1].map(s => {
      // Keep the tip light and wide enough to survive downsampling in profile.
      const r = s * (0.32 - t * 0.18), bow = t * (1 - t)
      return [root[0] * (1 - t) + x * t / 1000, root[1] * (1 - t) + (y * t + (x * 0.32 - 7) * bow + r) / 1000,
        root[2] * (1 - t) + (z * t - 0.55 * x * bow + r * 0.42) / 1000] as V3
    })), B.head, d => {
      d.cover = bare; ink(d, 0x806253)
      ink(d, 0xe5dac9, ease(0, 0.24, d.u))
    }, true)
  }
}

/** Cat: 0 grey tabby, 1 ginger, 2 black and white. */
export function cat(q: number, coat = 0): Made {
  const main = [0xa2978b, 0xd89556, 0x29282d][coat], pale = [0xe7ddca, 0xffe4bb, 0xeceae3][coat], stripe = [0x39322c, 0x99512a, 0x17171a][coat]
  const nose = [0xac665d, 0xd68375, 0x443035][coat]
  // A short bridge opens into broad cheekbones; the jaw narrows again at the throat.
  const headCount = 39, head: Ring[] = [
    [0, 0.235, -0.248, 0.017, 0.011, 0.019], [0, 0.237, -0.235, 0.036, 0.026, 0.032],
    [0, 0.239, -0.219, 0.052, 0.044, 0.039], [0, 0.241, -0.197, 0.058, 0.052, 0.041],
    [0, 0.237, -0.175, 0.051, 0.047, 0.037], [0, 0.224, -0.154, 0.042, 0.042, 0.038],
    [0, 0.203, -0.127, 0.041, 0.044, 0.046], [0, 0.181, -0.079, 0.046, 0.046, 0.054],
  ]
  // Mackerel markings, in mm: start along spine, height of tip, sweep, bow and half width.
  // The pairs at the shoulder and loin separate as they descend, leaving forks.
  const bars = [[-143, 161, 17, -8, 12], [-107, 134, 2, -13, 14], [-102, 168, 29, -7, 9],
    [-71, 122, 18, -10, 11], [-39, 152, 8, 7, 10], [-12, 118, 7, -7, 14], [21, 166, 2, 8, 9],
    [51, 125, -13, 6, 12], [55, 144, 16, 11, 10], [92, 111, 21, 9, 17], [133, 136, 19, 4, 16]]
  const skin: Paint = (d) => {
    ink(d, main)
    const x = Math.abs(d.x), { y, z } = d
    if (z > 0.19) {
      const bands = Math.cos(30 * d.u + 0.78 * Math.cos(13 * d.u) + d.x * 36 + d.ny * 0.27)
      ink(d, stripe, Math.max(ease(0.3 - 0.4 * d.u, 0.78, bands), ease(0.86, 0.94, d.u)))
      return
    }
    const face = ease(-0.154, -0.19, z), chin = face * ease(0.244, 0.218, y + x * 0.45)
    const bib = ease(-0.06, -0.143, z) * ease(0.225, 0.183, y) * ease(0.045, 0.02, x)
    const belly = ease(0.164, 0.111, y) * ease(0.094, 0.049, Math.abs(z)) * ease(-0.15, -0.78, d.ny)
    d.size = 0.009 - Math.max(0.002 * face, 0.004 * ease(0.11, 0.04, y))
    if (coat === 2) {
      const blaze = ease(-0.218, -0.239, z) * ease(0.268, 0.256, y + x * 1.3)
      const sock = (z < 0 ? 0.039 : 0.057) + d.x * 0.14
      ink(d, pale, Math.max(chin, blaze, bib, belly, ease(sock + 0.006, sock - 0.004, y)))
      return
    }
    const X = 1000 * x, Y = 1000 * y, Z = 1000 * z
    if (face < 1) {
      const spine = ease(18, 5, X) * ease(206, 232, Y)
      const leg = ease(67, 102, Math.abs(Z - 12)) * ease(146, 98, Y)
      const cuffs = ease(0.18, 0.9, Math.cos(y * 153 + z * 31 + Math.sin(x * 138))) * leg
      // Broader, softer bands where the moving haunch overlaps the finer rib cage mesh.
      const hip = ease(47, 98, Z) * ease(23, 55, X)
      let flank = 0
      for (const [start, tip, sweep, bow, width] of bars) {
        if (Y < tip || Math.abs(Z - start) > 54) continue
        const t = ease(238, tip, Y), arc = 4 * t * (1 - t)
        const centre = start + sweep * t + bow * arc + (3 - 2 * hip) * Math.sin(y * 124 + start + d.x * 21)
        const band = ease(width * (1.35 - 0.33 * t) + 5 * hip, 0, Math.abs(Z - centre))
        flank = Math.max(flank, band * ease(tip, tip + 42, Y))
      }
      ink(d, stripe, (1 - face) * Math.max(0.88 * spine, (0.8 - 0.32 * hip) * flank, 0.68 * cuffs))
    }
    if (face > 0) {
      // Distance up the sloping forehead from the bridge. The central notch of the M
      // splits into two narrow tracks that run back between the ears.
      const s = 0.6 * (Y + Z - 16), fork = ease(5, 19, s)
      const inner = ease(7.4, 0.6, Math.abs(X - 9 * fork - 1.3 * Math.sin(s * 0.24))) * ease(-2, 13, s) * ease(244, 258, Y)
      const outer = ease(8, 0.8, Math.abs(X - 15 - 8 * ease(14, 33, s) + 3 * Math.sin(0.14 * s))) * ease(254, 271, Y)
      const temple = ease(9, 0.6, Math.abs(X - 31 - 0.27 * (s - 15))) * ease(260, 279, Y)
      const brow = 0.82 * Math.max(inner, outer, temple) * ease(-158, -198, Z)
      // Two trailing lines follow the cheekbone, separated by a pale band below the eye.
      const trail = ease(-238, -181, Z), cheek = ease(29, 42, X) * ease(-158, -198, Z)
      const upper = ease(8, 2, Math.abs(Y - 254 - 11 * trail))
      const lower = ease(9, 2, Math.abs(Y - 239 + 6 * Math.sin(trail * 4)))
      ink(d, pale, face * (0.32 * ease(25, 5, X) * ease(259, 240, Y) + 0.42 * cheek * ease(10, 1, Math.abs(Y - 246))))
      ink(d, stripe, face * Math.max(brow, cheek * Math.max(0.9 * upper, lower * 0.81)))
    }
    ink(d, pale, Math.max(chin, bib * 0.72, belly * 0.65, ease(0.044, 0.022, y) * 0.88))
  }
  return beast(q, {
    n: [49, headCount, 23], curlTail: true, head,
    // Deep rib cage, soft belly rising into the flank and a rounded croup.
    trunk: [[0, 0.178, -0.15, 0.03, 0.036, 0.035], [0, 0.177, -0.114, 0.05, 0.057, 0.062],
      [0, 0.174, -0.066, 0.058, 0.062, 0.07], [0, 0.171, -0.012, 0.059, 0.062, 0.067],
      [0, 0.174, 0.037, 0.055, 0.06, 0.07], [0, 0.181, 0.083, 0.049, 0.058, 0.064],
      [0, 0.183, 0.122, 0.056, 0.058, 0.062], [0, 0.18, 0.161, 0.046, 0.048, 0.051], [0, 0.18, 0.181, 0.019, 0.023]],
    tail: [[0, 0.2, 0.16, 0.018, 0.018], [0, 0.2, 0.2, 0.015, 0.015], [0, 0.176, 0.244, 0.014, 0.014], [0, 0.14, 0.293, 0.013, 0.013], [0, 0.134, 0.34, 0.012, 0.012], [0, 0.147, 0.367, 0.011, 0.011], [0, 0.161, 0.375, 0.007, 0.007]],
    front: { rings: [[0.03, 0.203, -0.092, 0.022, 0.035], [0.038, 0.158, -0.101, 0.025, 0.034],
      [0.039, 0.119, -0.086, 0.019, 0.026, 0.021], [0.037, 0.092, -0.089, 0.016, 0.019],
      [0.036, 0.058, -0.098, 0.013, 0.015], [0.036, 0.033, -0.1, 0.014, 0.016], ...paw(0.036, -0.11)],
      at: [[0.18, -0.105], [0.119, -0.079], [0.036, -0.1], [0, -0.11]] },
    // Bury the open thigh root inside the rump so it cannot cut across the dorsal bars.
    hind: { m: q >= 0.5 ? 16 : 10, rings: [[0.022, 0.203, 0.121, 0.016, 0.032],
      [0.032, 0.181, 0.115, 0.028, 0.046, 0.048], [0.038, 0.162, 0.11, 0.031, 0.052, 0.054],
      [0.04, 0.125, 0.1, 0.027, 0.044, 0.036], [0.04, 0.098, 0.116, 0.021, 0.032, 0.023],
      [0.039, 0.078, 0.142, 0.016, 0.021, 0.016], [0.038, 0.061, 0.154, 0.013, 0.016, 0.013],
      [0.037, 0.035, 0.146, 0.012, 0.013], ...paw(0.037, 0.133)],
      at: [[0.18, 0.127], [0.116, 0.085], [0.062, 0.155], [0, 0.133]] },
    hair: 0.009, skin, k: 0.018, neckAt: [0.42, 0.61], pivots: { chest: [0, 0.185, 0.03], neck: [0, 0.194, -0.11], head: [0, 0.235, -0.165] },
    nose: { at: [0, 0.234, -0.255], r: [0.0055, 0.003, 0.0025], color: nose },
    long: 0.44, high: 0.24, extra: (f, near) => {
      if (near) catBrow(f, head, headCount, skin)
      f.both(() => {
        catEar(f, near, main, stripe)
        catEye(f, near, [0xb5aa69, 0xd7a45e, 0xa2bd80][coat], skin, coat === 2 ? main : pale)
        if (!near) return
        catMuzzle(f, pale, coat === 2 ? pale : main, nose)
        const toe: Paint = d => {
          d.cover = fur; d.size = 0.004; ink(d, pale)
          ink(d, main, 0.24 * ease(0.6, 0.88, Math.abs(d.v)))
          ink(d, nose, ease(0.003, 0.001, d.y))
        }
        for (const [x, z, bone] of [[0.036, -0.11, B.legs + 2], [0.037, 0.133, B.legs + 8]]) {
          for (const i of [-1.5, -0.5, 0.5, 1.5]) {
            // The middle pair carries further forward; draw all four back into one paw.
            const tx = x + i * 0.0095, tz = z - 0.029 + (Math.abs(i) - 0.5) * 0.004
            f.limb([[tx, 0.008, tz, 0.0038, 0.0065], [tx, 0.0105, tz + 0.007, 0.0057, 0.01, 0.011],
              [x + i * 0.007, 0.012, z - 0.008, 0.005, 0.008]],
              { n: 3, m: 6, bone, paint: toe, k: 0, cap: [true, false] })
          }
        }
      }, other)
    },
  })
}

/** Paw bends forwards under the wrist. The section's positive axis now faces the ground. */
function paw(x: number, z: number): Ring[] {
  return [[x, 0.016, z + 0.006, 0.016, 0.014, 0.014], [x, 0.012, z - 0.006, 0.019, 0.012, 0.014, 2.5], [x, 0.01, z - 0.02, 0.016, 0.009, 0.01]]
}

/** Street dog of India: lean, curled tail. 0 fawn, 1 black with white, 2 patched brown. */
export function dog(q: number, coat = 0): Made {
  const skin: Paint = (d) => {
    const under = ease(-0.3, -0.85, d.ny)
    if (coat === 0) { ink(d, 0xa1835f); ink(d, 0x6f5338, ease(0.55, 1, d.ny) * ease(0.36, 0.44, d.y) * 0.75); ink(d, 0xcfbb9c, under * 0.65); ink(d, 0xd9cbb2, ease(0.09, 0.03, d.y)); ink(d, 0x3a2a20, ease(-0.44, -0.485, d.z) * 0.8) }
    else if (coat === 1) { ink(d, 0x1b1a1b); ink(d, 0xe8e4da, Math.max(ease(0.12, 0.08, d.y), under * ease(0.05, -0.1, d.z) * ease(0.47, 0.44, d.y), ease(0.018, 0.012, Math.abs(d.x)) * ease(0.5, 0.52, d.y) * ease(-0.36, -0.4, d.z))) }
    else { ink(d, 0xe2dccf); ink(d, 0x6f4526, ease(0.1, 0.35, Math.sin(d.z * 13 + 1.1) + Math.sin(d.y * 17 + d.z * 7) * 0.7)); if (d.z < -0.32) ink(d, 0x6f4526, ease(0.02, 0.035, Math.abs(d.x))) }
    d.size = 0.016 - 0.01 * Math.max(ease(-0.33, -0.44, d.z), ease(0.2, 0.04, d.y))
    if (d.z < -0.36) {
      const orbit = Math.hypot(Math.abs(d.x) - 0.038, d.y - 0.552, d.z + 0.408)
      ink(d, 0x201916, ease(0.031, 0.009, orbit) * 0.9)
    }
  }
  return beast(q, {
    trunk: [[0, 0.4, -0.285, 0.04, 0.045, 0.06], [0, 0.4, -0.24, 0.072, 0.075, 0.1], [0, 0.39, -0.13, 0.083, 0.09, 0.118], [0, 0.395, 0.0, 0.078, 0.082, 0.098], [0, 0.415, 0.12, 0.066, 0.068, 0.066], [0, 0.41, 0.215, 0.064, 0.066, 0.068], [0, 0.4, 0.28, 0.03, 0.035, 0.04]],
    head: [[0, 0.5, -0.5, 0.021, 0.017, 0.022], [0, 0.507, -0.472, 0.03, 0.022, 0.03], [0, 0.516, -0.43, 0.034, 0.027, 0.036], [0, 0.536, -0.395, 0.049, 0.039, 0.047], [0, 0.55, -0.35, 0.063, 0.051, 0.055], [0, 0.538, -0.3, 0.06, 0.055, 0.056], [0, 0.496, -0.26, 0.057, 0.058, 0.062], [0, 0.452, -0.21, 0.063, 0.063, 0.075], [0, 0.42, -0.14, 0.067, 0.06, 0.078]],
    tail: [[0, 0.435, 0.265, 0.022, 0.022], [0, 0.475, 0.31, 0.019, 0.019], [0, 0.54, 0.335, 0.02, 0.02], [0, 0.6, 0.315, 0.02, 0.02], [0, 0.625, 0.26, 0.0185, 0.0185], [0, 0.6, 0.215, 0.01, 0.01]],
    // Sample the turn into the paw and the point of the hock more closely at near range.
    n: [16, 16, q >= 0.5 ? 17 : 13],
    front: { rings: [[0.045, 0.42, -0.19, 0.032, 0.062, 0.056], [0.058, 0.33, -0.185, 0.031, 0.046, 0.044], [0.06, 0.25, -0.172, 0.022, 0.028, 0.026], [0.058, 0.15, -0.18, 0.017, 0.0195, 0.0185],
      [0.057, 0.075, -0.185, 0.0165, 0.018, 0.0175], [0.057, 0.035, -0.192, 0.021, 0.021, 0.021],
      [0.057, 0.018, -0.21, 0.025, 0.017, 0.02], [0.057, 0.014, -0.232, 0.019, 0.013, 0.014]],
      at: [[0.42, -0.215], [0.275, -0.165], [0.09, -0.184], [0, -0.205]] },
    hind: { rings: [[0.04, 0.41, 0.195, 0.032, 0.066, 0.064], [0.058, 0.335, 0.175, 0.036, 0.066, 0.058], [0.06, 0.265, 0.17, 0.027, 0.046, 0.036],
      [0.057, 0.2, 0.218, 0.019, 0.027, 0.023], [0.055, 0.148, 0.262, 0.0175, 0.023, 0.017],
      [0.054, 0.08, 0.25, 0.015, 0.016, 0.016], [0.054, 0.032, 0.236, 0.02, 0.019, 0.02],
      [0.054, 0.017, 0.216, 0.024, 0.016, 0.019], [0.054, 0.014, 0.196, 0.0185, 0.013, 0.014]],
      at: [[0.41, 0.215], [0.275, 0.142], [0.15, 0.264], [0, 0.225]] },
    hair: 0.016, skin, k: 0.04, neckAt: [0.44, 0.6], pivots: { chest: [0, 0.42, 0.02], neck: [0, 0.45, -0.22], head: [0, 0.525, -0.3] },
    nose: { at: [0, 0.51, -0.506], r: [0.015, 0.0095, 0.007], color: 0x18130f },
    long: 0.85, high: 0.49, extra: (f, near) => {
      f.eye([0.038, 0.552, -0.408], 0.0105, [0.95, 0.46, -0.84], B.head, 0x694021, true, 0.58)
      f.both(() => {
        // Prick ear: the rim turns forward around a deep concha. Both skins meet along the edge.
        const sections = [[26, 550, -340, 16, 5], [35, 577, -347, 24, 21], [40, 596, -347, 27, 24],
          [44, 618, -345, 24, 20], [49, 642, -340, 17, 13], [54, 664, -333, 7, 5], [55, 671.4, -330, 1.5, 0]]
        const cols = near ? 10 : 4
        for (const front of [true, false]) {
          const rows = sections.filter((_, i) => near || i % 2 === 0).map(([x, y, z, w, depth]) =>
            Array.from({ length: cols + 1 }, (_, i): V3 => {
              const u = 2 * i / cols - 1, bow = Math.sqrt(1 - u * u)
              const cup = depth * bow * (front ? 0.66 - u * u : 1)
              return [(x + u * w) / 1000, (y - u * w * 0.4) / 1000, (z + u * w * 0.56 + cup) / 1000]
            }))
          f.sheet(rows, B.head, d => {
            skin(d); d.cover = fur; d.size = 0.006
            ink(d, 0x2c211c, ease(0.53, 1, d.u) * 0.62)
            if (front) ink(d, coat === 1 ? 0x594342 : 0x9c7060, ease(0.92, 0.42, Math.abs(d.v)) * ease(0.08, 0.35, d.u) * ease(0.96, 0.68, d.u))
          }, front)
        }
        if (!near) return
        // Follow the lip from the philtrum around the whisker pad to the cheek (mm).
        const lip = [[0, 495, -510], [11, 493, -507], [20, 492, -500], [26, 493, -488],
          [29, 494, -472], [31, 496, -451], [33, 500, -431], [36, 507, -414], [37, 513, -401]]
        const pad = [[-8, -14], [-1.5, 0], [0, 1.5], [1.5, 2], [9, 3.5], [19, -8]]
        f.sheet(lip.map(([x, y, z]) => pad.map(([h, r]): V3 => {
          const side = ease(0, 23, x)
          return [(x + side * r) / 1000, (y + h) / 1000, (z - (1 - side) * r) / 1000]
        })), B.head, d => {
          skin(d); d.cover = fur; d.size = 0.004
          ink(d, 0x211916, ease(0.6, 0.2, Math.abs(d.v)) * ease(1, 0.83, d.u))
        })
        // The middle pair of toes project a little farther than the outer pair.
        for (const [x, z, bone] of [[0.057, -0.232, B.legs + 2], [0.054, 0.196, B.legs + 8]]) {
          for (const i of [-1.5, -0.5, 0.5, 1.5]) {
            const toe = x + i * 0.012, tip = z - 0.014 + Math.abs(i) * 0.005
            f.limb([[toe, 0.01, tip, 0.005, 0.007], [toe, 0.014, tip + 0.008, 0.007, 0.013], [toe, 0.015, z + 0.015, 0.0065, 0.011]],
              { n: 4, m: 7, bone, k: 0, paint: d => { skin(d); d.cover = fur; ink(d, 0x40342c, ease(0.26, 0, d.u) * 0.6) } })
          }
        }
      }, other)
    },
  })
}

/** Zebu cow of the Indian street: 0 white-grey, 1 red-brown, 2 black pied. */
export function cow(q: number, coat = 0): Made {
  const skin: Paint = (d) => {
    const under = ease(-0.3, -0.9, d.ny), patch = ease(-0.05, 0.12, Math.sin(d.z * 4.3 + 0.6) + Math.sin(d.y * 7.3 + d.z * 3.1 + d.x * 4) * 0.75 - 0.25)
    if (coat === 0) { ink(d, 0xc6bfb2); ink(d, 0x8b857b, ease(1.15, 1.42, d.y) * ease(0.1, -0.5, d.z) * 0.7); ink(d, 0xa7a196, ease(0.5, 0.2, d.y) * 0.4) }
    else if (coat === 1) { ink(d, 0x724833); ink(d, 0x9c7354, under * 0.6); ink(d, 0xe9e0d0, ease(0.45, 0.3, d.y) * 0.5) }
    else { ink(d, 0xe7e2d8); ink(d, 0x1e1b1a, patch) }
    if (d.z < -1) {
      const x = Math.abs(d.x), orbit = Math.hypot((d.z + 1.125) / 0.063, (d.y - 1.245) / 0.043)
      const bridge = ease(0.055, 0.013, x) * ease(1.09, 1.24, d.y)
      ink(d, 0xe9dfca, bridge * (coat === 2 ? 0.95 : 0.18))
      ink(d, 0x31221b, ease(1.42, 0.42, orbit) * 0.86)
      ink(d, 0x2a2322, ease(-1.318, -1.401, d.z - 0.26 * (d.y - 1.04)))
      d.size = 0.013
    }
    // The long black switch starts below the hock, well behind the back legs.
    if (d.z > 0.78 && d.y < 0.61) {
      ink(d, 0x28201a, ease(0.61, 0.45, d.y)); d.size = 0.092
      return
    }
    // Dust and mud from below
    ink(d, 0x6b5943, ease(0.5, 0.12, d.y) * 0.45); d.rough = 0.8
  }
  const horn: Paint = (d) => { ink(d, 0x6b6152); ink(d, 0x211c18, ease(0.45, 0.9, d.u)); d.cover = bare; d.rough = 0.45; d.size = 0.02 }
  return beast(q, {
    n: [22, 20, 16],
    trunk: [[0, 1.0, -0.72, 0.1, 0.11, 0.18], [0, 1.03, -0.62, 0.19, 0.18, 0.31], [0, 1.03, -0.42, 0.235, 0.235, 0.37, 2.2], [0, 1.01, -0.12, 0.29, 0.225, 0.41, 2.2], [0, 1.02, 0.18, 0.305, 0.215, 0.41, 2.25], [0, 1.05, 0.44, 0.265, 0.2, 0.32, 2.5], [0, 1.065, 0.6, 0.255, 0.19, 0.25, 3], [0, 1.06, 0.74, 0.16, 0.15, 0.2, 2.6], [0, 1.05, 0.81, 0.07, 0.08, 0.11]],
    head: [[0, 1.03, -1.42, 0.068, 0.045, 0.055], [0, 1.05, -1.385, 0.096, 0.062, 0.075], [0, 1.095, -1.3, 0.098, 0.068, 0.092], [0, 1.18, -1.18, 0.108, 0.078, 0.14], [0, 1.265, -1.05, 0.138, 0.082, 0.165], [0, 1.3, -0.95, 0.112, 0.085, 0.145], [0, 1.265, -0.84, 0.11, 0.125, 0.2], [0, 1.2, -0.71, 0.14, 0.155, 0.27], [0, 1.11, -0.54, 0.17, 0.175, 0.31]],
    tail: [[0, 1.215, 0.77, 0.03, 0.03], [0, 1.16, 0.83, 0.024, 0.024], [0, 0.95, 0.85, 0.017, 0.017], [0, 0.7, 0.845, 0.0145, 0.0145], [0, 0.55, 0.84, 0.016, 0.016], [0, 0.46, 0.84, 0.036, 0.036], [0, 0.34, 0.835, 0.03, 0.03], [0, 0.25, 0.83, 0.006, 0.006]],
    // Keep the mobile roots inside the barrel at full reach. Carry the stifle
    // forward of the hock, narrowing above a broad, flat hoof wall.
    front: { rings: [[0.11, 1.06, -0.5, 0.08, 0.155, 0.145], [0.154, 0.84, -0.49, 0.093, 0.145, 0.135],
      [0.161, 0.65, -0.465, 0.065, 0.085, 0.078], [0.15, 0.48, -0.475, 0.046, 0.051, 0.05], [0.148, 0.42, -0.48, 0.051, 0.053, 0.056],
      [0.147, 0.3, -0.48, 0.038, 0.042, 0.04], [0.146, 0.16, -0.482, 0.043, 0.046, 0.044], [0.146, 0.1, -0.495, 0.041, 0.043, 0.048],
      [0.146, 0.07, -0.51, 0.053, 0.055, 0.061], [0.146, 0.01, -0.525, 0.061, 0.062, 0.074, 2.5]], at: [[1.02, -0.56], [0.72, -0.44], [0.42, -0.478], [0, -0.515]] },
    hind: { n: 17, flex: .53, rings: [[0.108, 1.09, 0.535, 0.082, 0.13, 0.13], [0.141, 0.94, 0.54, 0.101, 0.161, 0.159], [0.152, 0.82, 0.528, 0.095, 0.157, 0.15],
      [0.157, 0.72, 0.52, 0.078, 0.13, 0.109], [0.155, 0.58, 0.623, 0.052, 0.07, 0.065], [0.152, 0.5, 0.685, 0.047, 0.055, 0.058],
      [0.15, 0.4, 0.68, 0.039, 0.045, 0.042], [0.148, 0.28, 0.665, 0.038, 0.042, 0.04], [0.147, 0.15, 0.655, 0.043, 0.047, 0.044],
      [0.147, 0.1, 0.645, 0.041, 0.043, 0.048], [0.147, 0.07, 0.63, 0.053, 0.055, 0.061], [0.147, 0.01, 0.615, 0.061, 0.062, 0.074, 2.5]],
      at: [[1.05, 0.6], [0.74, 0.47], [0.5, 0.69], [0, 0.63]] },
    hair: 0.03, skin, k: 0.09, hoof: 0.105, neckAt: [0.5, 0.64], pivots: { chest: [0, 1.1, 0.05], neck: [0, 1.15, -0.68], head: [0, 1.28, -0.93] },
    nose: { at: [0, 1.035, q < 0.5 ? -1.425 : -1.394], r: [0.07, 0.04, 0.02], color: 0x2a2220 },
    long: 2.35, high: 1.4,
    extra: (f, near) => {
      // The six-sided distant skull cuts 17 mm deeper across the eye socket.
      f.eye([near ? 0.119 : 0.102, 1.245, -1.125], 0.022, [1, 0.26, near ? -0.45 : -0.11], B.head, 0x59351f, true, 0.56)
      if (!near) ear(f, [[0.09, 1.335, -0.99], [0.09, 1.255, -0.96]], [0.36, 1.215, -0.862], [0, -0.01, -0.024], skin, 0xb08d7c)
      else f.both(() => {
        // A pendulous ear broadens beyond its stem. The rolled edge joins both skins.
        const sections = [[85, 1294, -968, 36], [142, 1303, -959, 32], [205, 1296, -937, 48],
          [268, 1277, -907, 55], [321, 1241, -881, 39], [350, 1221, -867, 19], [360, 1215, -862, 3]]
        for (const front of [true, false]) {
          const rows = sections.map(([x, y, z, w]) => Array.from({ length: 9 }, (_, i): V3 => {
            const u = i / 4 - 1, bow = Math.sqrt(1 - u * u)
            const depth = x === 360 ? 0 : front ? 0.85 * bow ** 3 - 0.44 * bow : 0.62 * bow
            return [x / 1000, (y + w * u) / 1000, (z + w * (depth - 0.3 * u)) / 1000]
          }))
          f.sheet(rows, B.head, d => {
            skin(d); d.cover = fur; d.size = 0.012
            ink(d, 0x39271f, 0.66 * ease(0.58, 1, d.u))
            if (front) ink(d, 0xad7866, ease(0.94, 0.44, Math.abs(d.v)) * ease(0, 0.3, d.u) * ease(1, 0.76, d.u))
          }, !front)
        }
        // The nose leather wraps around the upper lip. Roll the wings out at the
        // top of each nostril and recess the floor, still clear of the muzzle.
        const nostril = (x: number, y: number) => Math.hypot((Math.abs(x) - 0.046 - 0.42 * (y - 1.043)) / 0.015, (y - 1.043) / 0.011)
        const pad = [0.994, 1.002, 1.012, 1.023, 1.031, 1.037, 1.043, 1.049, 1.055, 1.061, 1.07, 1.083]
        f.sheet(pad.map(y => Array.from({ length: 13 }, (_, i): V3 => {
          const u = i / 12, v = (y - 1.039) / 0.045
          const x = u * (0.088 - 0.027 * v ** 2 - 0.049 * v ** 4), r = nostril(x, y)
          const wing = 0.005 * Math.exp(-5 * (r - 1.28) ** 2) - 0.011 * ease(1.08, 0.34, r)
          const wrap = (0.095 - 0.065 * v ** 4) * u ** 5 + 0.047 * v ** 4
          return [x, y, -1.455 + wrap - 0.009 * v - wing]
        })), B.head, d => {
          const hole = ease(1.08, 0.48, nostril(d.x, d.y))
          ink(d, 0x3e302e); ink(d, 0x100b0b, hole)
          d.cover = bare; d.size = 0.01; d.rough = 0.32 + 0.45 * hole
        }, true)
      }, other)
      f.both(() => f.limb([[0.07, 1.36, -0.98, 0.03, 0.03], [0.14, 1.4, -0.98, 0.027, 0.027], [0.195, 1.49, -1.0, 0.02, 0.02], [0.19, 1.59, -1.04, 0.004, 0.004]], { n: near ? 8 : 3, m: 8, bone: B.head, paint: horn, k: 0, side: [0, 0, 1] }), other)
      // Hump, dewlap and udder
      f.limb([[0, 1.24, -0.64, 0.06, 0.07, 0.08], [0, 1.29, -0.54, 0.09, 0.115, 0.12], [0, 1.29, -0.42, 0.088, 0.105, 0.12], [0, 1.2, -0.26, 0.07, 0.07, 0.08]], { n: 8, m: 12, bone: B.chest, paint: (d) => { d.cover = fur; d.size = 0.03; skin(d) }, k: 0.1 })
      // Fold both sides of the dewlap into one hanging edge under the throat.
      const steps = near ? 14 : 4
      f.both(() => f.sheet(Array.from({ length: steps + 1 }, (_, i) => {
        const t = i / steps, fullness = Math.sin(Math.PI * t)
        return (near ? [0, 0.36, 0.68, 0.89, 1] : [0, 0.68, 1]).map((s): V3 => {
          const fold = 1 + 0.28 * Math.sin(t * 23 + s * 2)
          return [0.047 * fold * Math.sqrt(1 - s) * fullness, 1.19 - 0.4 * t - s * (0.07 + 0.226 * fullness), -0.98 + t * 0.44 + s * 0.02]
        })
      }), (_x, _y, z) => [B.neck, B.chest, ease(-0.9, -0.65, z)], d => {
        d.cover = fur; d.size = 0.019; skin(d); ink(d, 0x67513e, 0.24 * ease(0.55, 1, Math.abs(d.v)))
      }, true), other)
      f.limb([[0, 0.69, 0.32, 0.05, 0.03, 0.03], [0, 0.66, 0.42, 0.09, 0.07, 0.07], [0, 0.68, 0.52, 0.07, 0.05, 0.05]], { n: 5, m: 10, bone: B.body, paint: (d) => { ink(d, 0xc7a08f); d.cover = bare; d.rough = 0.8; d.size = 0.02 }, k: 0.06 })
    },
  })
}

/** Goat: 0 brown, 1 white. */
export function goat(q: number, coat = 0): Made {
  const main = coat ? 0xeee9dd : 0xa3693c, shade = coat ? 0xbfae97 : 0x5c3422
  const dark = coat ? 0x877363 : 0x261d1b, pale = coat ? 0xfff9ea : 0xe7c89b
  const skin: Paint = d => {
    const x = Math.abs(d.x), { y, z } = d
    ink(d, main)
    if (z < -0.48) {
      // Tan rails from the poll past the eyes, with a dark streak down each cheek.
      const brow = y - 0.737 - (z + 0.585) * 0.55
      d.size = 0.009
      ink(d, shade, ease(0.03, 0.011, x) * ease(-0.024, 0.015, brow))
      ink(d, pale, ease(0.024, 0.009, Math.abs(brow - 0.023)) * ease(0.009, 0.025, x))
      ink(d, dark, ease(0.026, 0.008, Math.abs(brow)) * ease(0.015, 0.033, x))
      ink(d, pale, Math.max(ease(-0.024, -0.05, brow), ease(-0.655, -0.697, z)))
      ink(d, shade, ease(-0.691, -0.712, z) * ease(0.64, 0.66, y))
      ink(d, shade, ease(-0.52, -0.48, z))
      return
    }
    // A black dorsal stripe broadens over the withers. Lighter belly, throat and inside legs.
    const neck = ease(-0.18, -0.42, z), legs = ease(0.39, 0.26, y)
    const stripe = ease(0.045 + 0.02 * neck, 0.012, x) * ease(0.566, 0.626, y)
    ink(d, shade, Math.max(neck * 0.64, ease(0.53, 0.645, y) * 0.74, legs))
    ink(d, dark, Math.max(stripe, legs * ease(0.05, 0.083, x)) * (coat ? 0.27 : 1))
    // Keep the dark stockings continuous around the shin, even from the far side.
    const inside = legs * ease(0.067, 0.049, x) * ease(0.11, 0.34, y)
    ink(d, pale, Math.max(ease(-0.23, -0.86, d.ny) * (1 - legs) * 0.86, inside * 0.28))
    ink(d, shade, ease(0.14, 0.034, y) * 0.42)
    if (z > 0.37 && y > 0.6) ink(d, pale, ease(0.3, 0.72, Math.abs(d.v)))
  }
  // The heel ends just behind the two toes, directly under the fetlock.
  const ankle = (z: number): Ring[] => [
    [0.069, 0.121, z + 0.016, 0.015, 0.016, 0.015], [0.069, 0.08, z + 0.016, 0.019, 0.023, 0.017],
    [0.069, 0.046, z + 0.006, 0.017, 0.018], [0.069, 0.0085, z + 0.005, 0.018, 0.019, 0.015],
  ]
  return beast(q, {
    n: [16, q >= 0.5 ? 22 : 16, 13],
    trunk: [[0, 0.521, -0.36, 0.054, 0.057, 0.084], [0, 0.532, -0.302, 0.09, 0.097, 0.14],
      [0, 0.527, -0.23, 0.099, 0.12, 0.161], [0, 0.514, -0.135, 0.119, 0.116, 0.152],
      [0, 0.508, 0.035, 0.135, 0.115, 0.149], [0, 0.529, 0.185, 0.117, 0.106, 0.142],
      [0, 0.54, 0.284, 0.105, 0.106, 0.133, 2.4], [0, 0.531, 0.353, 0.081, 0.094, 0.089], [0, 0.526, 0.391, 0.034, 0.051, 0.046]],
    head: [[0, 0.654, -0.708, 0.024, 0.018, 0.02], [0, 0.661, -0.685, 0.033, 0.03, 0.034, 2.3],
      [0, 0.68, -0.647, 0.035, 0.035, 0.039], [0, 0.708, -0.601, 0.044, 0.042, 0.054],
      [0, 0.736, -0.553, 0.057, 0.051, 0.071, 2.2], [0, 0.75, -0.51, 0.053, 0.054, 0.064],
      [0, 0.73, -0.459, 0.048, 0.048, 0.056], [0, 0.661, -0.385, 0.057, 0.057, 0.081],
      [0, 0.581, -0.296, 0.079, 0.074, 0.102], [0, 0.547, -0.228, 0.077, 0.069, 0.093]],
    tail: [[0, 0.605, 0.375, 0.023, 0.016], [0, 0.65, 0.41, 0.031, 0.013], [0, 0.69, 0.42, 0.026, 0.01], [0, 0.72, 0.415, 0.008, 0.006]],
    front: { rings: [[0.05, 0.547, -0.249, 0.046, 0.076, 0.081], [0.065, 0.433, -0.246, 0.044, 0.064, 0.051],
      [0.074, 0.356, -0.214, 0.033, 0.047, 0.039], [0.071, 0.269, -0.228, 0.021, 0.026, 0.024],
      [0.069, 0.207, -0.232, 0.023, 0.023, 0.027], [0.069, 0.161, -0.232, 0.016, 0.017, 0.017], ...ankle(-0.248)],
      at: [[0.52, -0.27], [0.36, -0.215], [0.205, -0.232], [0, -0.248]] },
    hind: { rings: [[0.055, 0.554, 0.287, 0.047, 0.087, 0.084], [0.066, 0.455, 0.267, 0.044, 0.078, 0.08],
      [0.074, 0.376, 0.248, 0.041, 0.075, 0.055], [0.073, 0.31, 0.302, 0.026, 0.042, 0.035],
      [0.071, 0.256, 0.344, 0.023, 0.029, 0.022], [0.069, 0.194, 0.336, 0.016, 0.019, 0.017], ...ankle(0.312)],
      at: [[0.55, 0.3], [0.38, 0.232], [0.255, 0.344], [0, 0.312]] },
    hair: 0.023, skin, k: 0.038, hoof: 0.036, neckAt: [0.48, 0.62], pivots: { chest: [0, 0.57, 0.03], neck: [0, 0.6, -0.32], head: [0, 0.73, -0.48] },
    nose: { at: [0, 0.659, -0.714], r: [0.021, 0.013, 0.007], color: coat ? 0x79594e : 0x3a2b26 }, long: 1.1, high: 0.64,
    extra: (f, near) => {
      const beard: Paint = d => {
        d.cover = fur; d.size = 0.035
        ink(d, coat ? pale : dark); ink(d, shade, 0.47 * Math.abs(d.v))
      }
      f.limb([[0, 0.647, -0.669, 0.022, 0.026], [0, 0.614, -0.666, 0.019, 0.02],
        [0, 0.576, -0.652, 0.012, 0.012], [0, 0.552, -0.65, 0.003, 0.002]],
      { n: 6, m: 7, bone: B.head, k: 0, paint: beard })
      f.both(() => {
        f.limb([[0.023, 0.778, -0.522, 0.019, 0.024], [0.031, 0.826, -0.515, 0.016, 0.02],
          [0.043, 0.868, -0.479, 0.013, 0.016], [0.062, 0.896, -0.424, 0.008, 0.011], [0.067, 0.89, -0.364, 0.0015, 0.002]],
        { n: 12, m: 7, k: 0, bone: B.head, paint: d => {
          d.cover = bare; d.rough = 0.53
          ink(d, 0x685946); ink(d, 0xb6a381, 0.26 + 0.19 * Math.cos(d.u * 11 * Math.PI))
          ink(d, 0x2d2623, ease(0.39, 0.97, d.u))
        } })
        // The ear curls over at the top and broadens before the drooping tip.
        const ear = [[38, 754, -511, 15], [63, 759, -508, 21], [89, 753, -504, 24],
          [106, 735, -499, 24], [116, 714, -495, 19], [121, 696, -497, 10], [121, 689, -498, 1]]
        for (const front of [true, false]) {
          const rim = ear.filter((_, i) => near || i % 2 === 0).map(([x, y, z, w], i) =>
            (near ? [-1, -0.65, 0, 0.65, 1] : [-1, 0, 1]).map(v => {
              const tilt = Math.min(1, i / (near ? 4 : 2)), bow = Math.sqrt(1 - v * v)
              const cup = front ? bow * (0.65 * bow * bow - 0.45) : 0.52 * bow
              return [(x + v * w * tilt * 0.8) / 1000, (y + v * w * (1 - 0.61 * tilt)) / 1000,
                (z + w * (cup + v * tilt * 0.46)) / 1000] as V3
            }))
          f.sheet(rim, B.head, d => {
            d.cover = fur; d.size = 0.007
            ink(d, shade); ink(d, dark, ease(0.45, 0.96, d.u))
            if (front) ink(d, coat ? 0xd59884 : 0xae7260, ease(0.99, 0.36, Math.abs(d.v)) * ease(1, 0.68, d.u))
          }, !front)
        }
        if (!near) {
          f.eye([0.041, 0.737, -0.585], 0.011, [1, 0.2, -0.4], B.head, 0x6a4621, false)
          return
        }
        // Model the rectangular pupil in the cornea itself. The lids follow the cheek,
        // but the pupil stays level. All distances on the eye are in millimetres.
        const rows = [-1.85, -1.14, -0.88, -0.43, -0.24, 0.24, 0.43, 0.88, 1.14, 1.85]
        f.sheet(rows.map(h => Array.from({ length: 9 }, (_, i): V3 => {
          const t = i / 4 - 1, arch = Math.sqrt(1 - t * t), edge = ease(1.14, 1.85, Math.abs(h))
          const z = t * (13 + 6 * edge), y = h * (1.2 + 7 * arch + edge * 2)
          const cheek = 48.5 + z * 0.43 - y * 0.22 - 0.009 * (z * z + y * y - z * y)
          const dome = 3.1 * arch * (1 - h * h) + 2.8 - edge * 9 - 5 * ease(0.75, 1, Math.abs(t))
          return [(cheek + dome) / 1000, (737 + y) / 1000, (-585 + z) / 1000]
        })), B.head, d => {
          const h = Math.abs(rows[Math.round(d.u * (rows.length - 1))]), t = Math.abs(d.v)
          d.cover = bare; d.size = 0.01; d.rough = h < 1 && t < 1 ? 0.13 : 0.65
          ink(d, d.y > 0.737 ? 0xb58639 : 0xe9bb62)
          ink(d, 0x191514, Math.max(ease(0.55, 1, t), ease(0.58, 1.04, h)))
          if (h < 0.3) ink(d, 0x100e0d, ease(0.82, 0.55, t))
          if (h > 1.5) ink(d, dark)
        }, true)
        // A nostril on either side of the nose, and a cleft in the upper lip.
        const lip: Paint = d => { d.cover = bare; d.size = 0.01; d.rough = 0.45; ink(d, 0x211916) }
        f.limb([[0.009, 0.659, -0.721, 0.0015, 0.001], [0.014, 0.661, -0.719, 0.0038, 0.0025],
          [0.019, 0.665, -0.712, 0.0012, 0.001]], { side: [0, 1, 0], n: 3, m: 5, bone: B.head, paint: lip, k: 0 })
        const mouth = [[0, 646, -715], [7, 643, -715], [15, 643, -711], [22, 645, -706], [29, 650, -693], [32, 654, -675]]
        f.sheet([-1, -0.32, -0.12, 0.12, 0.32, 1].map(h => mouth.map(([x, y, z]) => {
          const pad = Math.abs(h) === 1 ? -9 : Math.abs(h) > 0.2 ? 1.7 : 0
          return [(x + pad * x / 32) / 1000, (y + h * 9) / 1000, (z - pad) / 1000] as V3
        })), B.head, d => {
          lip(d)
          if (Math.abs(d.u - 0.5) > 0.15) ink(d, pale, d.x === 0 && d.u > 0.5 ? 0.2 : 1)
        }, true)
        f.limb([[0.011, 0.636, -0.667, 0.011, 0.017], [0.014, 0.601, -0.663, 0.009, 0.013],
          [0.011, 0.568, -0.641, 0.001, 0.002]], { n: 4, m: 5, bone: B.head, k: 0, paint: beard })
        // The lower radius stays constant so the cloven toes both land flat.
        for (const [z, bone] of [[-0.248, B.legs + 2], [0.312, B.legs + 8]]) {
          for (const side of [-1, 1]) {
            const x = 0.069 + side * 0.011
            f.limb([[x, 0.015, z - 0.033, 0.008, 0.004, 0.015, 3], [x, 0.015, z - 0.014, 0.01, 0.021, 0.015, 3],
              [x, 0.015, z + 0.012, 0.01, 0.014, 0.015]], { n: 3, m: 6, k: 0, bone, paint: d => {
              d.cover = bare; d.rough = 0.5; ink(d, 0x302924); ink(d, 0x766357, ease(0.012, 0.035, d.y) * 0.65)
            } })
          }
        }
      }, other)
    },
  })
}

/** Squirrel: 0 red (Europe), 1 grey (Britain and North America), 2 striped palm squirrel (India). */
export function squirrel(q: number, coat = 0): Made {
  const main = [0xa6582c, 0x88847e, 0x896e51][coat], dark = [0x632d1b, 0x4e4844, 0x403528][coat]
  const warm = [0xcc7439, 0xab7849, 0xb68b59][coat], pale = [0xf3e6cf, 0xf2eee4, 0xebd8b2][coat]
  const fringe = [0xd98b50, 0xe7e4dc, 0xd4caba][coat]
  const skin: Paint = d => {
    const { y, z, ny } = d, v = Math.abs(d.v)
    ink(d, main)
    if (z > 0.1 || (z > 0 && y > 0.104)) {
      // Long, pale-tipped guard hairs along the two edges of the brush.
      const edge = Math.abs(2 * v - 1)
      d.size = 0.025
      ink(d, dark, 0.27 + 0.6 * ease(0.06, 0.56, edge))
      ink(d, fringe, Math.max(ease(0.54, 1, edge), ease(0.78, 1, d.u)) * (coat ? 0.82 : 0.44))
      return
    }
    ink(d, dark, ease(0.15, 0.94, ny) * 0.56)
    ink(d, warm, ease(0.64, -0.05, ny) * ease(0.065, 0.023, z) * 0.54)
    if (z < -0.082) {
      d.size = 0.0045
      ink(d, warm, ease(-0.097, -0.134, z) * 0.62)
      ink(d, pale, ease(0.093, 0.079, y) * ease(0.25, -0.5, ny))
    } else {
      const bib = ease(0.13, -0.53, ny) * ease(0.017, 0.036, y) * ease(0.079, 0.02, z) * ease(0.028, 0.017, Math.abs(d.x))
      ink(d, pale, bib)
      ink(d, dark, ease(0.025, 0.004, y) * 0.65)
      if (coat === 2) {
        // The three light stripes follow the widening back from nape to rump.
        const saddle = ease(-0.076, -0.047, z) * ease(0.088, 0.055, z) * ease(0.064, 0.08, y)
        ink(d, dark, saddle * 0.94)
        ink(d, pale, saddle * ease(0.096, 0.023, Math.min(v, Math.abs(v - 2 / 9))))
      }
    }
  }
  // Keep the stations of the three tail joints; the brush fans forward over the rump.
  const tail: Ring[] = [[0, 0.055, 0.085, 0.009, 0.009], [0, 0.075, 0.122, 0.014, 0.014, 0.017],
    [0, 0.125, 0.138, 0.031, 0.034, 0.028], [0, 0.185, 0.132, 0.04, 0.055, 0.036],
    [0, 0.232, 0.148, 0.033, 0.036, 0.023], [0, 0.243, 0.19, 0.019, 0.021, 0.014], [0, 0.225, 0.215, 0.003, 0.004, 0.003]]
  return beast(q, {
    trunk: [[0, 0.066, -0.075, 0.016, 0.017, 0.021], [0, 0.065, -0.06, 0.024, 0.025, 0.031],
      [0, 0.064, -0.033, 0.027, 0.03, 0.033], [0, 0.064, -0.005, 0.027, 0.032, 0.03],
      [0, 0.065, 0.033, 0.032, 0.035, 0.032], [0, 0.059, 0.067, 0.029, 0.034, 0.029], [0, 0.051, 0.095, 0.011, 0.014]],
    head: [[0, 0.087, -0.142, 0.0055, 0.0045, 0.006], [0, 0.088, -0.137, 0.01, 0.008, 0.01],
      [0, 0.092, -0.128, 0.014, 0.014, 0.016], [0, 0.096, -0.118, 0.0185, 0.02, 0.02],
      [0, 0.097, -0.106, 0.0215, 0.023, 0.0205], [0, 0.091, -0.09, 0.021, 0.022, 0.019],
      [0, 0.08, -0.073, 0.0215, 0.021, 0.0225], [0, 0.073, -0.055, 0.024, 0.023, 0.027], [0, 0.067, -0.04, 0.024, 0.024, 0.026]],
    tail,
    front: { m: 8, rings: [[0.014, 0.065, -0.055, 0.011, 0.016], [0.019, 0.047, -0.047, 0.009, 0.012],
      [0.02, 0.038, -0.046, 0.007, 0.0085], [0.019, 0.024, -0.054, 0.0055, 0.006], [0.018, 0.012, -0.058, 0.004, 0.0045],
      [0.018, 0.0055, -0.062, 0.006, 0.005], [0.018, 0.0035, -0.071, 0.006, 0.0033]],
      at: [[0.062, -0.055], [0.04, -0.047], [0.014, -0.057], [0, -0.066]] },
    hind: { n: 12, m: 8, rings: [[0.017, 0.062, 0.057, 0.015, 0.026], [0.022, 0.049, 0.046, 0.017, 0.026, 0.023],
      [0.024, 0.034, 0.04, 0.014, 0.019, 0.016], [0.025, 0.023, 0.056, 0.008, 0.011], [0.024, 0.014, 0.073, 0.005, 0.006],
      [0.023, 0.008, 0.072, 0.005, 0.005], [0.023, 0.005, 0.057, 0.006, 0.0047], [0.023, 0.0035, 0.041, 0.007, 0.0032]],
      at: [[0.055, 0.062], [0.032, 0.034], [0.014, 0.074], [0, 0.05]] },
    hair: 0.009, skin, k: 0.008, neckAt: [0.42, 0.56], pivots: { chest: [0, 0.066, 0.02], neck: [0, 0.075, -0.055], head: [0, 0.092, -0.09] },
    nose: { at: [0, 0.088, -0.1435], r: [0.0034, 0.0021, 0.0015], color: 0x39211e }, long: 0.24, high: 0.1, n: [11, 16, 10],
    extra: (f, near) => {
      f.eye([near ? 0.0158 : 0.0138, 0.10035, -0.1178], 0.0054, [1, 0.22, -0.35], B.head, 0x342016)
      if (near) {
        // Round the outside of the bend between the widely spaced tail sections. The edges sink into the brush.
        const crest = [[146, 96, 0, 1], [169, 79, 0, 1], [188, 77, 0, 1], [208, 81, -0.3, 0.95],
          [230, 93, -0.55, 0.8], [248, 109, -0.76, 0.65], [262, 132, -0.92, 0.37], [269, 156, -1, 0],
          [269, 176, -0.97, -0.24], [262, 198, -0.8, -0.6], [251, 210, -0.56, -0.83], [232, 214, -0.26, -0.96]]
        f.sheet(crest.map(([y, z, dy, dz], i) => [-1, -0.5, 0, 0.5, 1].map((s): V3 => {
          const width = Math.min(20, 4 + (crest.length - 1 - i) * 3), depth = s * s * width * 0.7
          return [s * width / 1000, (y + dy * depth) / 1000, (z + dz * depth) / 1000]
        })), (_x, _y, _z, u) => [B.tail2, B.tail3, ease(0.24, 0.55, u)], d => {
          d.cover = fur; d.size = 0.025; ink(d, dark)
          ink(d, fringe, (coat ? 0.82 : 0.44) * (1 - 0.83 * Math.abs(d.v)))
        }, true)
      }
      f.both(() => {
        // The broad ear turns outwards, with a rolled rim around its recessed pink bowl.
        const h = coat === 2 ? 0.74 : 1, cols = near ? 6 : 2
        const sections = [[105, 12, -101, 7], [116, 14, -99, 9], [123, 15, -97, 8], [128, 16, -95, 5], [130, 16, -94, 1.5]]
        for (const front of near ? [true, false] : [true]) {
          const rows = sections.filter((_, i) => near || i % 2 === 0).map(([y, x, z, w]) =>
            Array.from({ length: cols + 1 }, (_, j): V3 => {
              const v = 2 * j / cols - 1, arc = Math.sqrt(1 - v * v)
              const cup = (front ? 0.71 * arc ** 3 - 0.43 * arc : 0.54 * arc) * (w - 1.5)
              return [(x + v * w * 0.71 - cup) / 1000, (106 + (y - 106) * h - v * w * 0.3) / 1000, (z + v * w * 0.76 + cup) / 1000]
            }))
          f.sheet(rows, B.head, d => {
            d.cover = fur; d.size = 0.004; ink(d, main); ink(d, dark, ease(0.42, 0.96, d.u))
            if (front) ink(d, 0xb67d69, ease(0.96, 0.33, Math.abs(d.v)) * ease(0.91, 0.63, d.u))
          }, front)
        }
        // The red squirrel's winter ear tufts sweep back beyond the rounded pinna.
        if (coat === 0) for (const i of near ? [-1, 0, 1] : [0]) {
          f.sheet([0, 0.52, 1].map(t => [-1, 1].map(s => {
            const u = i * (3 + t) + s * (near ? 2 : 5) * (1 - 0.95 * t)
            return [(13 + 0.7 * u + 4 * t) / 1000, (123 + t * (17 - 3 * i * i) - 0.32 * u) / 1000,
              (-94 + 0.74 * u + 7 * t * t) / 1000] as V3
          })), B.head, d => { d.cover = fur; d.size = 0.007; ink(d, dark); ink(d, 0x301b14, d.u) }, true)
        }
        if (!near) return
        // A few uneven locks break up the taper on the last, independently turning section of the brush.
        for (const [x, y, dy, dz] of [[5, 255, -20, 30], [11, 253, -28, 29], [13, 244, -23, 24], [5, 237, -19, 20]]) {
          f.sheet([0, 0.48, 0.78, 1].map(t => [-1, 0, 1].map((s): V3 => {
            const bend = Math.sin(Math.PI * t), w = (1 - 0.97 * t) * 5
            return [(x + (s ? 1 : 5) * bend - 0.5 * x * t + s * w) / 1000,
              (y + dy * t + 5.5 * bend - s * w) / 1000, (186 + dz * t + 3 * bend) / 1000]
          })), B.tail3, d => { d.cover = fur; d.size = 0.02; ink(d, dark); ink(d, fringe, 0.15 + 0.63 * d.u) }, true)
        }
        // The lids slope up towards the temples. A broken cream rim sits outside the dark lash line.
        f.sheet([[4.3, 4, 1.6], [4.9, 4.6, 2.35], [5.9, 5.5, 2], [8, 7, -1.3]].map(([w, h, depth]) =>
          Array.from({ length: 13 }, (_, i): V3 => {
            const a = i * Math.PI / 6, z = w * Math.cos(a), y = h * Math.sin(a) + z * 0.1
            return [(16.4 + 0.33 * z - 0.2 * y + 0.92 * depth) / 1000, (100.5 + 0.98 * y + 0.21 * depth) / 1000,
              (-118 + 0.94 * z + 0.07 * y - 0.32 * depth) / 1000]
          })), B.head, d => {
          d.cover = fur; d.size = 0.0025; ink(d, main)
          ink(d, pale, ease(0.001, 0.005, Math.abs(d.y - 0.101)) * ease(1, 0.68, d.u) * (coat ? 0.8 : 0.53))
          ink(d, 0x281813, ease(0.56, 0.31, d.u))
        })
        // A short split lip wraps under the paired whisker pads (mm).
        const lip = [[0, 83, -142.1], [2, 82.4, -141.8], [4, 82, -140.2], [6.5, 82, -136.9], [9, 83, -134.7], [11, 84, -129]]
        f.sheet(lip.map(([x, y, z]) => [[-1.6, -2.7], [0, 0.4], [0.6, 0.7], [3.4, 2.2], [7, -0.5]].map(([dy, depth]): V3 =>
          [x / 1000, (y + dy) / 1000, (z - depth) / 1000])), B.head, d => {
          d.cover = fur; d.size = 0.002; ink(d, pale); ink(d, warm, ease(0.083, 0.089, d.y))
          if ((Math.abs(d.v) === 0.5 && d.y < 0.085) || Math.abs(d.x) < 0.0001) ink(d, 0x512d22, 0.93)
        }, true)
        // Whiskers flare from either side of the upper lip and curve back at the tips.
        for (const i of [-1, 0, 1]) {
          f.sheet([0, 0.32, 0.67, 1].map(t => [-1, 1].map(s => {
            const r = s * (0.12 - 0.095 * t)
            return [(8 + (28 - i * i * 4) * t) / 1000, (87 + i * (1.7 + 7 * t) - 3 * t * t + r) / 1000,
              (-136 - 6 * Math.sin(3.6 * t) + 3 * i * t + 0.6 * r) / 1000] as V3
          })), B.head, d => { d.cover = bare; ink(d, i ? 0x9b7c61 : 0x412c24) }, true)
        }
        // Four splayed foredigits and five hind toes, each arched over a short hooked claw.
        for (const [x, z, count, bone] of [[18, -71, 4, B.legs + 2], [23, 41, 5, B.legs + 8]]) {
          for (let j = 0; j < count; j++) {
            const i = j - (count - 1) / 2, reach = 10 - 1.4 * i * i
            f.sheet([[0, 1.85, 5.7], [0.5, 1.7, 5], [0.82, 1.25, 3.9], [1, 0.25, 0.7]].map(([t, w, height]) =>
              [-1, 0, 1].map((s): V3 => [(x + i * (2.1 + 2.5 * t) + s * w) / 1000,
                (s ? 0.25 : height) / 1000, (z + 4 - t * (reach + 4)) / 1000])), bone, d => {
              d.cover = fur; d.size = 0.002; ink(d, main); ink(d, dark, 0.44); ink(d, 0x2d2018, ease(0.48, 0.94, d.u))
            })
          }
        }
      }, other)
    },
  })
}
