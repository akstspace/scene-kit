// Scenic sections in metres. The map pins are approximate public viewpoints or
// features; relief, river lengths and distances between islands are compressed.
import { TAU, THREE, rng } from './build.mjs'
import { noise } from './peaks.mjs'

const { sin, cos, abs, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
const list = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const pick = (a, r) => a[Math.floor(r() * a.length)]
const power = (x, p) => Math.sign(x) * abs(x) ** p
const rock = c => ['alpine-rock', c], moss = c => ['green-cliff', c], red = c => ['red-strata', c]
const ice = c => ['blue-ice', c], frost = c => ['wind-snow', c], reef = c => ['coral-shallows', c]
const water = c => ['current', c], leaf = c => ['green-cliff', c]
const slate = rock(0x69716e), basalt = rock(0x41433f), ochre = red(0xb6855c), lime = rock(0xe4dbc0)
const jungle = moss(0x44723a), scrub = moss(0x829c46), fir = moss(0x375c3f), turf = moss(0x91ae53)
const sand = frost(0xffedc4), shell = frost(0xfff9e5), snow = frost(0xffffff), blue = ice(0x8dd7ec)
const mint = water(0x5bcfca), lagoon = water(0x169dba), brine = water(0x14648b), jade = water(0x258f86)
const lace = water(0xe8ffff), spray = frost(0xf8ffff), level = 0.68

// The same grade rectangles serve walking and rigid bodies. Each entry describes
// a piece of dry ground, reef or ice; channels and plunge pools stay open.
function site(name, tags, where, at, turn, [w, d], mass, land, model) {
  return {
    name, tags, where, at, turn, clear: [[0, 0, w, d]], mass,
    contacts: land.map(([x, z, width, depth, h]) => [x, z, width, depth, 0, h]),
    build(b) { b.blocks(...land.map(box => box.slice(0, 4))); model(b) },
  }
}

// Rows travel left to right. In profile they run from upstream to downstream
// (along -Z), then down the face, so their normals go from +Y to -Z.
function strip(b, s, a, c, flat = false) {
  const n = a.length - 1
  b.skin(s, n, 1, (u, v) => (v ? c : a)[Math.round(u * n)], { flat })
}

// For horizontal rings, increasing angle runs from +X towards -Z. Connect
// outside to inside and finish at a single crown without a degenerate pole.
function crown(b, s, edge, centre) {
  const p = []
  for (let i = 1; i < edge.length; i++) p.push(...edge[i - 1], ...edge[i], ...centre)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  b.add(g, s)
}

// Close an exposed edge down to grade. Shores that meet the ground at one
// endpoint need only one triangle; a collapsed quad has an undefined normal.
function closeEdge(b, s, p, q) {
  const ground = ([x,,z]) => [x,0,z]
  if (p[1] && q[1]) strip(b,s,[p,q],[ground(p),ground(q)])
  else if (p[1] || q[1]) crown(b,s,[p,q],ground(p[1] ? p : q))
}

// A stack of contour lines [radius factor, elevation, material, dx, dz, relief].
// The optional warp operates in plan and also shapes the waterline.
function mound(b, x, z, rx, rz, lines, { n = 22, rough = 0.1, p = 1, warp, peak = 0, foot = 0 } = {}) {
  const phase = x * 1.71 + z * 0.73 + rz
  function ring([r, y, , dx = 0, dz = 0, relief = 0]) {
    return list(n + 1, i => {
      const a = TAU * (i % n) / n
      const f = r * (1 + rough * (0.53 * sin(3 * a + phase) + 0.31 * sin(7 * a + y * 0.12) + 0.16 * cos(13 * a - phase)))
      const u = power(cos(a), p) * f, v = -power(sin(a), p) * f
      const [X, Z] = warp ? warp(u, v, a, r) : [u, v]
      return [x + dx + X * rx, y + relief * (0.6 * sin(4 * a + phase) + 0.4 * cos(9 * a)), z + dz + Z * rz]
    })
  }
  let prev = ring([1, foot])
  for (const line of lines) {
    const next = ring(line)
    strip(b, line[2], prev, next, true); prev = next
  }
  const [, y, s, dx = 0, dz = 0] = lines.at(-1)
  crown(b, s, prev, [x + dx, y + peak, z + dz])
}

// A broken wave has two submerged lips and a higher, sinuous spine.
function ripple(b, x, z, length, width, height, s, y = level, arc = 0, slope = 0, n = 10) {
  b.skin(s, n, 2, (u, v) => {
    const a = u - 0.5, k = 0.04 + sin(PI * u) ** 0.6
    return [x + a * length, y - 0.04 + (v === 0.5 ? height * k : 0),
      z + arc * (1 - 4 * a * a) + a * slope + ((0.5 - v) * k + sin(u * 15 + x) * 0.23) * width]
  })
}

function sea(b, rx, rz, s, glint, seed, count = 36) {
  const rand = rng(seed)
  const p = 0.56 + 0.18 * (0.5 + 0.5 * sin(seed))
  const coast = list(90, i => {
    const a = i * TAU / 90, f = 1 - 0.055 * sin(a * 2) ** 2 * (1 + 0.45 * sin(7 * a + seed) + 0.32 * cos(15 * a))
    return [rx * f * power(cos(a), p), -rz * f * power(sin(a), p)]
  })
  b.floor(s, coast, 0, level)
  for (let i = 0; i < count; i++) {
    const a = rand() * TAU, r = Math.sqrt(rand()) * 0.88
    ripple(b, rx * r * cos(a), rz * r * sin(a), 2 + rand() * 0.14 * rx, 0.3 + rand(), 0.1 + rand() * 0.18, glint, level, rand() - 0.5, rand() * 2 - 1, 5)
  }
}

// A continuous cliff. Survey stations are [x, lip z, lip height, rear z];
// beds descend as [fractional height, projection towards viewer, material].
// End faces follow the same joints as the front and back.
function wall(b, path, beds, top, rugged = 1, spacing = 2.8) {
  const cols = [path[0]]
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], c = path[i], n = Math.ceil((c[0] - a[0]) / spacing)
    for (let j = 1; j <= n; j++) cols.push(a.map((q, k) => mix(q, c[k], j / n)))
  }
  let front = cols.map(([x, z, h]) => [x, h, z]), rear = cols.map(([x, , h, z]) => [x, h, z])
  strip(b, top, rear, front)
  for (const [t, depth, s] of beds) {
    const next = cols.map(([x, z, h]) => {
      const seam = sin(0.37 * x + 1.9 * t) + 0.5 * cos(x * 1.53) + 0.32 * sin(2.93 * x + t * 7)
      return [x, h * (t + 0.08 * t * (1 - t) * sin(0.15 * x + t)), z - depth - rugged * seam * (1 - t ** 5)]
    })
    const back = cols.map(([x, , , z], i) => [x, next[i][1], z + 0.45 * rugged * (1 - t) * sin(x)])
    strip(b, s, front, next, true); strip(b, s, back, rear, true)
    strip(b, s, [rear[0], front[0]], [back[0], next[0]])
    strip(b, s, [front.at(-1), rear.at(-1)], [next.at(-1), back.at(-1)])
    front = next; rear = back
  }
}

function rockfall(b, seed, count, x, z, dx, dz, size, colors, y = 0) {
  const r = rng(seed)
  for (let j = 0; j < count; j++) {
    const X = x + dx * (r() - 0.5), Z = z + dz * (r() - 0.5), a = size * (0.22 + 0.78 * r()), c = pick(colors, r)
    mound(b, X, Z, a, a * (0.55 + r() * 0.55), [[0.83, y + a * 0.48, c], [0.46, y + a * (0.62 + r() * 0.62), c, a * 0.14, 0, a * 0.16]],
      { n: 8, p: 0.71, rough: 0.17, foot: y, peak: a * 0.12 })
  }
}

const broadleaf = [0x335731, 0x4c742f, 0x678739, 0x799749, 0x295940]
const evergreen = [0x214935, 0x284737, 0x477145, 0x356345, 0x234f47]
function grove(b, seed, count, x, z, dx, dz, y, height, pines = false, palette = pines ? evergreen : broadleaf) {
  const r = rng(seed)
  for (let i = 0; i < count; i++) {
    const a = TAU * r(), radius = Math.sqrt(r()), X = x + radius * dx * sin(a), Z = z + radius * dz * cos(a)
    const h = height * (0.56 + 0.5 * r()), s = leaf(pick(palette, r))
    // Sink the roots into the irregular underlying contour.
    b.post(['wood', 0x855937], X, 0, Z, h * 0.045, h * 0.029, y + h * 0.61, 5)
    if (pines) {
      b.post(s, X, y + h * 0.16, Z, h * 0.235, h * 0.04, h * 0.56, 6)
      b.post(s, X, y + h * 0.42, Z, h * 0.19, 0, h * 0.62, 6)
    } else {
      b.ball(s, X, y + h * 0.63, Z, h * 0.41, 5, 0.84)
      b.ball(leaf(pick(palette, r)), X + h * 0.14, y + h * 0.82, Z - h * 0.06, h * 0.26, 5, 0.89)
    }
  }
}

function palm(b, x, z, y, h, lean, azimuth) {
  const r = rng(Math.round((x + 101) * 450 + z * 5))
  const trunk = t => [x + lean * t * (1.7 - 0.7 * t), t ? y + h * t : 0.3, z + t * h * 0.13 * cos(x)]
  for (let i = 0; i < 4; i++) b.beam(['wood', 0x9b7751], trunk(i / 4), trunk((i + 1) / 4), (0.047 - i * 0.005) * h, 0, 6)
  const [X, Y, Z] = trunk(1)
  b.ball(leaf(0x63622f), X, Y, Z, h * 0.08, 6)
  for (let i = 0; i < 10; i++) {
    const a = azimuth + i * 2.4, l = (0.35 + r() * 0.21) * h, drop = i / 9 * 0.84
    b.skin(leaf(pick([0x386731, 0x529236, 0x709a3d, 0x97b64b], r)), 2, 4, (u, v) => {
      const w = (u - 0.5) * (0.02 + sin(v * PI)) * 0.3, d = v * (0.8 + drop * 0.26)
      return [X + (d * cos(a) - w * sin(a)) * l, Y + (v * (0.96 - drop * 0.3 - (0.42 + drop) * v) - abs(w) * 0.55) * l, Z + (d * sin(a) + w * cos(a)) * l]
    }, { both: true })
  }
}

// Individual flutes in a water curtain share their wet edges. The profile of
// the sheet is [elevation, z, width multiplier, lateral drift]. A bent crest
// can be specified across its width, for instance on the Horseshoe Falls.
const whitewater = [0xe8fafa, 0xd4eef2, 0xffffff, 0xa9d7e3, 0xefffff, 0xc3e6ee]
function fall(b, x, w, path, { arc = () => 0, tint = 0x62c5c6, foam = 1, grain = 1.18, colors = whitewater, run = 5, ledge = false } = {}) {
  const [H, Z] = path[0], [Y, toe, spread = 1, drift = 0] = path.at(-1)
  const n = Math.max(6, Math.ceil(w / grain)), rand = rng(Math.round(923 * H + 31 * x + w))
  const profile = [[H - 0.34, Z + run], [H + 0.09, Z + run * 0.52], ...path]
  const sheets = profile.map(([h, z, f = 1, dx = 0], j) => list(n + 1, i => {
    const u = i / n - 0.5, a = u * w, wash = (H - h) / (H - Y)
    const fluting = 0.54 * sin(i * 19.13) + 0.32 * cos(i * 61.6 + j * 0.63) + 0.14 * sin(i * 1.2 + j)
    return [x + a * f + dx, h + Math.min(0.14, foam * 0.12) * fluting, z + arc(a) + fluting * (0.3 + 0.86 * wash) * foam]
  }))
  for (let i = 0; i < n; i++) {
    const s = pick(colors, rand), bright = rand() < 0.29
    const sheet = (mat, start, end) => {
      if(end>start)b.skin(['cascade',mat[1]], 1, end - start, (u, v) => sheets[start + Math.round(v * (end - start))][i + u], { both: true })
    }
    sheet(water(bright ? 0xb9edeb : tint), 0, 2)
    sheet(water(bright ? s : pick([tint, 0xa0e0e1, 0xc7ecea], rand)), 2, 3)
    // Whiten the water on the descent, breaking up any continuous stripes
    // in the longer drops while keeping the crest clearly translucent in hue.
    const seam = profile.length - 1 - (i%3 === 0 ? 2 : 1)
    sheet(water(s), 3, seam)
    sheet(water(i%4 ? pick([0xffffff,0xeffcfc,0xd3ecf2],rand) : s), seam, profile.length - 1)
  }
  const count = Math.max(3, Math.ceil(w * spread / (foam * 2.36)))
  for (let i = 0; i < count; i++) {
    const a = w * ((i + 0.5) / count - 0.5), r = foam * (1.38 + 1.54 * rand()), h = Math.min(Y * 0.91, r * 0.59)
    const X = x + a * spread + drift, z = toe + arc(a)
    b.ball(i % 3 ? spray : lace, X, Y, z, r, 5, h / r)
    if (!ledge && i % 2 === 0) ripple(b, X, z - r * 1.32, 4.2 * r, r * 1.2, 0.27 * r, lace, Y, -0.5 * r, r * (rand() - 0.5), 6)
  }
}

function plunge(b, x, w, y, z, bottom = level, reach = 6, opts) {
  const h = y - bottom, q = Math.min(2, h * 0.15)
  fall(b, x, w, [[y, z], [y - 0.23 * q, z - reach * 0.19], [y - q, z - reach * 0.34],
    [bottom + h * 0.6, z - reach * 0.62], [bottom + h * 0.18, z - reach * 0.84, 1.04], [bottom, z - reach, 1.1]], opts)
}

function plume(b, x, z, r, h, s) {
  mound(b, x, z, r, r*0.93, [[0.98,h*0.33,s],[0.68,h*0.78,s,0.2,0,h*0.14],[0.31,h,s,0.4,0,h*0.06]],
    { n: 12, rough: 0.14, peak: 0.09*h })
}

// ---- Rivers and waterfalls -------------------------------------------------

function niagara(b) {
  sea(b, 94, 62, water(0x288e8b), mint, 7, 62)
  const bend = x => 32 * (Math.sqrt(1 - (x / 72) ** 2) - 1) - 18 * (x / 68) ** 6
  // The river wraps around the recess in the limestone, from Table Rock
  // to the wooded tip of Goat Island. The centre is almost entirely spray.
  const lip = list(35, i => { const x = (i - 17) * 4; return [x, 13 + bend(x), 27, 49 - 0.0025 * x * x] })
  wall(b, [[-85,-13,28,12],[-77,-29,27,25], ...lip, [76,-26,27,19],[85,-8,27,8]],
    [[0.88,1,slate],[0.69,0,basalt],[0.34,-1,rock(0x5c5549)],[0.14,2,basalt],[0,6,slate]], water(0x20887d))
  plunge(b, 0, 136, 27.1, 12.6, level, 8, { arc: bend, grain: 1.3, foam: 1.35, run: 16, tint: 0x3da999 })
  // Pale converging tongues ride on the upper rapids, set back from the lip.
  for (let i=0; i<29; i++) {
    const x=(i-14)*4.37, z=18+bend(x), len=7+6*(1+sin(i*2.7))
    b.skin(i%5 ? water(0x61b8a8) : lace, 2, 6, (u,v) => {
      const k=sin(v*PI), dx=(1-v)*x*0.061 + 0.67*sin(v*4+i)
      return [x+dx+(u-0.5)*(0.1+k*1.6),26.91+(u===0.5 ? k*0.38 : 0),z+len*(1-v)]
    })
  }
  for (const dir of [-1,1]) {
    mound(b, dir * 76, 2, 10, 29, [[0.95,24,slate],[0.85,27.7,rock(0xb7ae89)],[0.73,28.5,turf]], { p: 0.73 })
    grove(b, dir + 44, dir < 0 ? 8 : 18, dir * 76, 4, 5, 15, 27.7, dir < 0 ? 4 : 7)
    rockfall(b, dir + 61, 16, dir * 80, -28, 12, 14, 4.1, [slate,basalt])
  }
  for (let i = 0; i < 17; i++) {
    const x = (i - 8) * 5.6
    plume(b, x, 3.5 + bend(x), 5.8 + 1.1 * sin(i), 1.9 + 1.1 * cos(i * 3.1), i % 3 ? spray : lace)
    ripple(b, x, 16 + 4 * cos(i), 6.8, 1.1, 0.43, mint, 27)
  }
  const current=rng(731)
  for(let i=0;i<42;i++) {
    const x=(current()-.5)*95
    ripple(b,x,bend(x)-5-current()*32,3+current()*21,.45+current(),.21+current()*.23,
      water(i%4?0x73c6bb:0xbde2dc),level,current()*1.8,-x*.09,9)
  }
}

function jog(b) {
  sea(b, 80, 48, water(0x426b5f), water(0x72a399), 58)
  const gneiss = rock(0x756659), wet = rock(0x433d37)
  wall(b, [[-72,6,82,24],[-58,-5,98,37],[-44,3,96,38],[-33,3,96,40],[-24,0,99,42],[-12,8,90,42],
    [0,4,91,41],[15,1,94,42],[27,1,94,40],[36,5,92,39],[52,5,92,37],[61,-9,96,34],[73,-3,79,21]],
  [[0.96,2,jungle],[0.91,2.4,gneiss],[0.82,1,wet],[0.65,3,rock(0x61554d)],[0.54,4,wet],[0.43,6,gneiss],[0.18,7,wet],[0.1,11,slate],[0,17,jungle]], moss(0x587438), 2)
  for (const [x,z,r,h] of [[-60,-3,13,91],[-26,-1,8,75],[3,1,12,84],[31,0,8,79],[60,-7,15,68],[49,-10,11,32]]) {
    mound(b, x, z, r, r, [[0.98,h*0.39,gneiss],[0.86,h*0.74,wet,0,1,3],[0.62,h-3,gneiss,2,3,2],[0.42,h,jungle,2,4,1]], { p: 0.62, rough: 0.24, peak: 2 })
  }
  // Raja's unbroken drop, the diagonal Roarer, Rocket's split jets, and the
  // more gently sloping Rani. All four join the same boulder-strewn pool.
  fall(b, -38, 9.2, [[96.1,2.6],[95,-0.6],[84,-3.7],[67,-6,0.8],[36,-9,0.69,-1],[16,-13,1,-1],[level,-21,1.52,-2]], { grain: 0.63, foam: 1.1 })
  fall(b, -12, 6, [[90,7],[88,4],[73,1,0.7,-2],[57,-5,1.6,-6],[53,-8,1.3,-10],[34,-12,1,-17],[level,-21,1.85,-23]], { grain: 0.7 })
  for (const i of [-1,0,1]) fall(b, 19 + i * 4, i ? 2.5 : 4.4, [[94.1,0.5],[92,-3],[72,-6,0.7,i],[68,-8,1.5,i],[49,-10,1,2*i],[44,-12,1.1,3*i],[level,-20,1.9,5*i]], { foam: 0.83 })
  fall(b, 43, 9, [[92.1,4.6],[91,2],[65,-4,0.9,-1],[49,-9,1,1],[29,-15,1.3,-2],[level,-24,2.2,-4]], { grain: 0.7 })
  grove(b, 71, 22, -39, 20, 23, 12, 87, 15); grove(b, 77, 20, 35, 25, 27, 8, 88, 12)
  for (const [x,z,r,h] of [[-40,-20,5,4],[-34,-20,3.8,3],[19,-21,5,3], [39,-23,4,2.7]]) plume(b,x,z,r,h,spray)
  rockfall(b, 828, 37, -2, -22, 38, 18, 6, [slate,gneiss,wet]); rockfall(b, 231, 15, -58, -22, 17, 15, 6.5, [slate,gneiss])
}

function iguazu(b) {
  const fern = moss(0x588337), iron = red(0x794e38), river = water(0x798975)
  sea(b, 94, 63, water(0x467c79), water(0x88b6ae), 41, 47)
  wall(b, [[-85,-3,28,16],[-65,3,30,37],[-49,3,30,38],[-33,17,37,44],[-11,17,37,50],[8,21,36,49],
    [38,21,36,48],[50,3,32,41],[74,3,32,26],[86,-8,31,16]],
  [[0.89,0,iron],[0.72,1,basalt],[0.67,1.8,jungle],[0.48,1,iron],[0.26,1,basalt],[0,5,fern]], river)
  wall(b, [[-72,-15,12,10],[-52,-15,12,21],[-35,-7,15,25],[-19,-7,15,25],[-11,-2,13,25],[2,2,11,27]],
    [[0.84,0.5,fern],[0.74,1.2,iron],[0.44,0,basalt],[0.2,1.5,iron],[0,4,jungle]], jade)
  for (const [x,w,h,z,toe] of [[-60,16,30,3,12],[-24,14,37,17,15],[-14,5,37,17,13.4],[15,13,36,21,level],[31,11,36,21,level],[55,9,32,3,level],[67,10,32,3,level],[-65,7,12,-15,level],[-54,9,12,-15,level],[-30,9,15,-7,level],[-21,4,15,-7,level]]) {
    plunge(b, x, w, h + 0.12, z - 0.42, toe, toe > 1 ? 6 : 8, { foam: 0.95, grain: 0.96, tint: 0x95bbb0 })
  }
  for (const [x,z,r,h] of [[-78,-4,10,32],[-42,9,9,34],[-43,-13,8,15],[-4,13,9,36],[44,8,9,34],[80,0,9,33],[-1,-13,10,7],[28,-27,13,6]]) {
    mound(b, x, z, r, r * 1.18, [[0.91,h*0.62,iron],[0.81,h*0.82,jungle],[0.65,h,fern]], { peak: 1.4, rough: 0.2 })
    grove(b, x + 120, h < 10 ? 11 : 7, x, z, 0.65*r, 0.6*r, h - 1.3, 5 + r * 0.15)
  }
  rockfall(b, 175, 27, 23, -18, 49, 17, 4.4, [iron,basalt,jungle])
  grove(b, 92, 12, 12, 39, 28, 5, 34, 7)
}

function angel(b) {
  const amber = red(0xbf7551), wet = rock(0x564144), veneer = red(0x89503c)
  sea(b, 81, 52, water(0x457567), jade, 532)
  wall(b, [[-68,7,98,25],[-56,-5,119,38],[-37,-2,124,39],[-26,4,116,43],[-14,6,122,44],[-4,8,117,43],[5,8,117,44],
    [17,3,121,43],[28,0,119,42],[37,3,121,40],[52,-6,117,36],[64,2,101,28]],
  [[0.96,1,scrub],[0.89,2,amber],[0.86,0,veneer],[0.79,-1,amber],[0.54,2,veneer],[0.39,4,wet],[0.37,7,amber],[0.23,9,veneer],[0,19,jungle]], jungle, 2.2, 2)
  for (const [x,z,r,h] of [[-53,-3,13,111],[-33,-3,8,103],[-18,4,7,115],[19,2,8,113],[28,-1,9,94],[48,-6,11,113]]) {
    mound(b, x, z, r, r * 1.2, [[0.86,h*0.31,wet],[0.83,h*0.61,veneer,1,0,3],[0.95,h*0.91,amber,2,3,2],[0.67,h,veneer,3,4,1],[0.58,h+2,jungle,3,4]], { n: 16, p: 0.64, rough: 0.24, peak: 1.5 })
  }
  // The wind opens the long plume into a veil above the sloping talus fan.
  mound(b, -1, -3, 28, 29, [[0.85,8,jungle],[0.57,19,wet,-2,5,2],[0.32,27,rock(0x746964),-1,6,1.2]], { peak: 3 })
  fall(b, 0, 6, [[117.1,7.8],[116.6,5.7],[110,3,0.85],[93,1,0.69,1],[77,-1,0.9,2],[56,-3.7,1.3,1],[35,-5.5,1.8,-1],[26,-7,2.45,-3]], { grain: 0.31, foam: 0.95, ledge: true })
  // Wind pulls a thin second ribbon off the curtain into the splash zone.
  fall(b,1,1.58,[[58,-3.3],[54,-3.9],[44,-4.7,1.6,1],[36,-6,1.9,3],[24,-9,2.7,2]], { foam:0.54, ledge:true, run:1.6, tint:0xd9f0ef })
  for (const k of [-1,1]) fall(b, -3 + k * 3, 4, [[27,-5],[25,-8],[20,-14,0.72,k*2],[13,-20,1.3,k*3],[7,-27,0.87,k*2],[level,-33,1.5,k*1.6]], { foam: 0.75, grain: 0.6 })
  for (const d of [-1,1]) {
    mound(b, d * 42, -4, 34, 29, [[0.88,10,jungle],[0.64,23,jungle,0,6,5],[0.41,33,scrub,0,7,4]], { peak: 4, rough: 0.19 })
    grove(b, 301+d, 24, d * 44, -21, 21, 9, 0, 18)
    grove(b, 93+d, 9, d * 42, 3, 9, 9, 28, 12)
  }
  rockfall(b, 52, 33, -5, -31, 51, 15, 4.3, [wet,slate,veneer])
}

function victoria(b) {
  const seam = red(0x955d3f), rockface = rock(0x524239)
  sea(b, 96, 49, water(0x3d7873), water(0x95c1b6), 145, 54)
  wall(b, [[-89,0,38,19],[-78,3,39,29],[-39,3,39,38],[-30,2,40,38],[-19,7,39,40],[25,7,39,39],[35,4,39,37],[65,4,39,34],[76,-1,39,28],[88,-1,39,17]],
    [[0.94,1,seam],[0.82,-0.2,rockface],[0.66,1,basalt],[0.59,2,seam],[0.33,1,rockface],[0.16,2,basalt],[0,4,rockface]], water(0x497e6b))
  // Cataract and Livingstone Islands interrupt the straight Zambezi lip.
  for (const [x,z,w] of [[-31,10,9],[30,12,7],[70,6,4]]) {
    mound(b, x, z, w, 14, [[0.91,31,rockface],[0.86,39.6,seam],[0.77,40.5,scrub]], { peak: 1.2, rough: 0.14 })
    grove(b, 65 + x, 8, x, z, w * 0.6, 7, 39.5, 6)
  }
  for (const [x,w,z] of [[-68,19,3],[-49,17,3],[-10,18,7],[12,24,7],[44,15,4],[59,11,4],[80,11,-1]]) {
    plunge(b, x, w, 39.1, z - 0.35, level, 7, { tint: 0xb5cfc4, grain: 1.45, foam: 1.48, run: 9 })
  }
  for (let i = 0; i < 21; i++) {
    const x = -76 + i * 7.4
    plume(b, x, -9 - 3 * sin(i), 4.9 + sin(i * 5), 6 + cos(i * 0.39) * 1.7, i % 2 ? spray : lace)
  }
  for (const d of [-1,1]) {
    mound(b, 58*d, -27, 24, 10, [[0.92,9,basalt],[0.68,13,jungle],[0.54,14,scrub]], { peak: 1.3, rough: 0.16 })
    grove(b, 88+d, 14, 58*d, -27, 15, 5, 12.5, 6)
  }
}

function yosemite(b) {
  const granite = rock(0xc8bcac), warm = rock(0xac9f8c), stain = rock(0x706961)
  sea(b, 83, 55, water(0x4b7f75), water(0x9fcbc3), 28)
  wall(b, [[-74,6,73,28],[-59,7,97,36],[-41,10,109,38],[-30,7,117,42],[-21,9,112,44],[-9,9,112,45],
    [1,6,115,46],[20,12,99,42],[37,10,91,40],[57,8,102,39],[69,10,75,27]],
  [[0.96,1,granite],[0.85,2,warm],[0.62,1,granite],[0.45,3,warm],[0,12,slate]], granite, 1.6, 2.5)
  mound(b, -15, 9, 11, 4, [[0.86,53,stain],[0.53,89,stain],[0.6,111,stain]], { p: 0.67 })
  wall(b, [[-52,-13,50,21],[-36,-9,46,16],[-25,-9,42,18],[-9,-9,42,20],[-2,-16,34,17],[8,-21,25,20],[19,-21,25,17],[30,-15,33,19],[42,-14,52,22]],
    [[0.84,2,granite],[0.55,0,warm],[0.36,3,stain],[0,6,granite]], warm, 2)
  for (const [x,z,r,h] of [[-56,2,20,84],[-32,5,9,101],[9,9,13,94],[36,4,17,75],[52,0,23,62],[-24,-12,14,33],[33,-15,12,38]]) {
    mound(b, x, z, r, r*0.8, [[0.91,h*0.48,warm],[0.77,h*0.77,granite,2,1,2],[0.54,h*0.94,warm,3,4,2],[0.28,h,granite,4,5]], { p: 0.8, rough: 0.09, peak: 1.2 })
  }
  plunge(b, -15, 7.8, 112.1, 8.6, 42, 11, { grain: 0.51 })
  fall(b, -15, 6, [[42.5,-3],[42.2,-8],[37,-11,0.85,8],[32,-16,0.96,13],[25,-21,1.15,27],[24,-23,1.1,28],[level,-31,1.9,29]], { grain: 0.56 })
  for (const d of [-1,1]) grove(b, 32+d, 41, d*48, -22, 19, 10, 0, 16, true)
  rockfall(b, 31, 37, 6, -33, 56, 20, 6.5, [warm,granite,stain])
}

function skogafoss(b) {
  const lava = rock(0x443e37), heath = moss(0x85a235)
  sea(b, 79, 58, water(0x397985), water(0x7dabaa), 29)
  wall(b, [[-71,-9,33,25],[-52,-4,49,32],[-36,-1,57,38],[-21,-3,62,43],[-13,3,60,44],[13,3,60,43],[19,-2,61,40],[34,-6,58,39],[52,-8,53,35],[74,-4,42,17]],
    [[0.95,1,heath],[0.91,1.4,jungle],[0.85,0,lava],[0.58,-1,basalt],[0.43,-0.3,lava],[0.37,1,fir],[0.23,3,basalt],[0,7,slate]], heath, 1.9)
  for (const d of [-1,1]) {
    mound(b, d * 45, -8, 29, 32, [[0.88,13,basalt],[0.73,25,fir,2,5,4],[0.53,39,jungle,1,11,4],[0.33,54,heath,1,15,2]], { peak: 3 })
    mound(b, d * 43, -30, 21, 18, [[0.89,2,lava],[0.54,3.8,rock(0x544e41),0,1,0.5]], { rough: 0.19, peak: 1 })
    rockfall(b, 54+d, 32, d * 27, -26, 22, 21, 3.7, [basalt,lava,slate])
  }
  plunge(b, 0, 25, 60.1, 2.8, level, 11, { grain: 0.47, foam: 1.46, tint: 0xb9dbdd, colors: [0xffffff,0xe5f2fb,0xd4e9f4,0xf5ffff] })
  for (const d of [-1,1]) plunge(b, 13.1*d, 0.93, 60, 2, level, 8.2, { foam: 0.47 })
  for (let i = 0; i < 7; i++) {
    plume(b, (i - 3) * 4.4, -11.5 + sin(i), 4.5, 6 + sin(i * 1.3) * 1.6, spray)
    ripple(b, 2.2 * sin(i), -16 - 4.6*i, 28 - 2*i, 2, 0.48, lace, level, -1.6, i % 2 ? 3 : -2)
  }
}

function kuangSi(b) {
  const tufa = rock(0xdac597), honey = rock(0xad935e), pool = water(0x53c9c1)
  sea(b, 70, 56, water(0x3db0aa), water(0x8dded2), 90)
  // Offset, scalloped travertine dams. Each plunge feeds a wide shelf before
  // the next lip; the bright blue-green lower pools extend under the canopy.
  for (const [x,z,w,h,foot,depth,jets] of [
    [6,29,60,42,26,13,[[-7,6],[1,8],[12,2]]],[-2,19,77,26,17,19,[[-13,4],[-5,7],[5,11],[15,5]]],
    [-4,6,86,17,9,19,[[-14,13],[3,7],[13,7]]],[0,-9,96,9,4,17,[[-28,8],[-15,12],[2,14],[14,7],[27,8]]],
    [4,-27,89,4,level,21,[[-22,16],[-6,13],[13,18],[28,6]]],
  ]) {
    const scallop = a => 0.002 * a * a + 0.68 * sin(a * 0.39 + h)
    wall(b, list(29, i => { const a = w * (i / 28 - 0.5); return [x+a,z+scallop(a),h,z+depth] }),
      [[0.96,0.3,tufa],[0.86,-0.1,honey],[0.65,0.7,scrub],[0,1.6,tufa]], pool, 0.45)
    for (const [a,width] of jets) plunge(b, x+a, width, h+0.09, z-0.24, foot, Math.min(5, (h-foot)*0.44 + 1.5), { foam: 0.52, grain: 1.35, arc: u => scallop(u+a), tint: 0x80e0d2 })
  }
  for (const [x,z,r,h] of [[-27,24,15,41],[34,23,16,44],[-40,7,16,23],[41,4,19,18],[-44,-17,16,12],[48,-18,14,9]]) {
    mound(b, x, z, r, r*1.21, [[0.94,h*0.52,honey],[0.79,h*0.76,jungle],[0.64,h,scrub]], { peak: 2.6, rough: 0.15 })
    grove(b, 70+x, 13, x, z, 0.63*r, 0.67*r, h-2.1, 12)
  }
  rockfall(b, 333, 22, -24, -31, 20, 11, 3, [honey,tufa,jungle])
}

function banGioc(b) {
  sea(b, 94, 59, water(0x2d9585), water(0x76cdb2), 207)
  const mineral = rock(0x978361), dam = [[0.92,0.3,scrub],[0.61,0.2,mineral],[0.36,1,jungle],[0,2,slate]]
  for (const [x,z,r,h] of [[-54,28,27,52],[-26,35,22,44],[34,34,24,58],[61,22,19,50]]) {
    mound(b, x, z, r, r*0.82, [[0.73,h*0.52,slate],[0.54,h*0.81,jungle,4,1,3],[0.24,h,scrub,6,2,2]], { peak: 2.4, rough: 0.19 })
  }
  wall(b, [[-81,-1,26,20],[-72,4,26,29],[-52,4,26,34],[-39,12,31,37],[-15,14,32,38],[17,14,32,43],[54,14,32,39],[76,4,32,29]], dam, jade)
  wall(b, [[-34,2,19,16],[-24,0,19,16],[22,0,19,21],[59,0,19,17],[72,-9,19,11]], dam, mint)
  wall(b, [[-38,-21,9,4],[-23,-15,9,4],[11,-15,9,5],[26,-19,9,4],[59,-19,9,5],[74,-16,9,1]], dam, jade)
  for (const [x,width,y,z,to] of [[-64,11,26,4,level],[-55,3,26,4,level],[-4,16,32,14,19],[16,18,32,14,19],[39,20,32,14,19],
    [-13,11,19,0,9],[2,12,19,0,9],[18,10,19,0,9],[36,17,19,0,9],[52,10,19,0,9],[-16,11,9,-15,level],[1,15,9,-15,level],[34,14,9,-19,level],[51,11,9,-19,level]]) {
    plunge(b, x, width, y+0.12, z-0.3, to, 5, { foam: 0.81, grain: 1.42, tint: 0x81d7cb })
  }
  for (const [x,z,r,h] of [[-78,0,10,27],[-40,-5,14,30],[20,-13,7,13],[67,-12,10,21],[-34,-26,11,6]]) {
    mound(b, x, z, r, 1.15*r, [[0.9,h*0.67,mineral],[0.7,h,jungle]], { peak: 2, rough: 0.16 })
    grove(b, 90+x, 10, x, z, 0.6*r, 0.66*r, h-1, 6)
  }
  rockfall(b, 20, 22, 13, -32, 63, 12, 3.2, [mineral,basalt])
}

function rhine(b) {
  const chalk = rock(0xd0c8b3), grey = rock(0x878477), shoal = water(0x388b81)
  sea(b, 92, 58, water(0x207971), water(0x78bdae), 75, 58)
  const lip = x => 5 - 0.003 * x*x + 3.2 * sin(0.096*x)
  wall(b, list(49, i => { const x = (i-24)*3.3; return [x,lip(x),15,44-0.003*x*x] }),
    [[0.91,2,grey],[0.57,5,basalt],[0.44,9,chalk],[0.22,10,grey],[0,14,slate]], shoal, 0.58)
  for (const [x,w] of [[-61,25],[-34,28],[-2,14],[25,20],[50,21],[67,9]]) {
    fall(b, x, w, [[15.1,0],[14,-3],[9,-7],[8,-11,1.1],[4,-14,1.09],[level,-19,1.2]],
      { arc: u => lip(x+u), foam: 1.26, grain: 1.25, tint: 0x67c1b7, run: 17 })
  }
  // The two limestone remnants stand *in* the cataract. A thicket tops the
  // larger of the two, and a shallow rock apron fans out towards the pool.
  for (const [x,z,r,h] of [[-14,-1,9,27],[10,1,7,21],[-79,3,10,18],[76,3,10,21]]) {
    mound(b, x, z, r, r*1.45, [[0.92,h*0.39,grey],[0.66,h*0.67,chalk,1,2,1],[0.55,h*0.91,grey,-0.5,3],[0.42,h,scrub,-0.5,3]], { p: 0.78, rough: 0.22, peak: 0.5 })
    grove(b, 200+x, abs(x) > 40 ? 12 : 4, x, z+3, r*0.4, r*0.46, h-1.3, 6)
  }
  rockfall(b, 81, 35, -11, -16, 45, 19, 5, [grey,basalt,chalk])
  for (let i = 0; i < 16; i++) ripple(b, -54 + i*7, 18 + 5*sin(i), 9, 1.6, 0.67, mint, 15, -1, -2)
}

// ---- Reefs, islands and coasts ---------------------------------------------

const shoal = reef(0x64d6c1), cay = reef(0xffedc0), coral = reef(0xe4b18b), kelp = reef(0x649b75)

// Shoals are low reliefs above the darker broad water surface. The two sides
// of the reef can have very different slopes and carry separate lines of surf.
function shoalRing(b, plan, beds, segments = 76) {
  let prev
  for (const [radius, y, s, detail = 0] of beds) {
    const row = list(segments+1, i => {
      const a = i % segments * TAU / segments
      const [x,z] = plan(a, radius + detail*(0.6*sin(11*a) + 0.4*cos(19*a)))
      return [x, y, z]
    })
    if (prev) strip(b, s, prev, row, true)
    prev = row
  }
}

function surf(b, x, z, width, arc, tilt, amplitude, waves = 2) {
  const random=rng(Math.round(31*x+523*z+width))
  for (let i = 0; i < waves; i++) {
    const X = x + sin(i*4) * width*0.08, Z = z - i*(4 + 2.6*amplitude), len = width*(1 - 0.07*i)
    // Break only portions of each shoaling crest. Carry its tangent through
    // each patch of foam; the gaps vary from one wave to the next.
    ripple(b, X, Z, len, 3.2*amplitude, amplitude*.62, mint, level, arc, tilt, 32)
    for(let start=-.46;start<.43;) {
      const span=Math.min(.48-start,.07+random()*.21), a=start+span*.5
      const crest=Z+arc*(1-4*a*a)+tilt*a-.29*amplitude
      ripple(b,X+len*a,crest,span*len,(.65+random())*amplitude,amplitude*(.7+random()*.58),lace,level,arc*span*span,(tilt-8*arc*a)*span,9)
      start+=span+.017+.064*random()
    }
  }
}

function bommie(b, x, z, r, h, color, foot = 0) {
  mound(b, x, z, r, r*0.82, [[0.94,foot+h*0.57,kelp],[1.09,foot+h*0.81,color],[0.68,foot+h,color,0,0,h*0.12]],
    { n: 12, rough: 0.21, peak: 0.09*h, foot })
}

function barrier(b) {
  sea(b, 94, 72, brine, water(0x3c95af), 524, 52)
  // The heart-shaped patch reef in Hardy Lagoon: a notch on the north
  // side, two swells of coral, a long taper and a detached outer reef flat.
  const heart = (u, v) => [u * (1 + 0.54*v), v - 0.33 * Math.exp(-19*u*u) * Math.max(0,v)]
  const center = -12
  mound(b, center, -2, 35, 38, [[0.96,0.84,lagoon],[0.9,1.08,shoal],[0.81,1.25,reef(0xbaead8)],[0.73,2.1,kelp],
    [0.64,3.8,coral,0,0,0.55],[0.55,3.1,cay],[0.43,2.8,shoal],[0.19,2.5,reef(0x72aa85)]], { n: 80, warp: heart, rough: 0.055 })
  const colors = [coral,reef(0xffbb95),cay,reef(0xec8d77),reef(0xb39472),reef(0xf0cd69)]
  const r = rng(622)
  for (let i = 0; i < 41; i++) {
    const a = i*TAU/41, f = 0.57 + r()*0.13, [u,v] = heart(cos(a)*f,sin(a)*f)
    bommie(b, center + 35*u, -2 + 38*v, 1.5+r()*2.2, 2.1+r()*2.7, pick(colors,r), 1.4)
  }
  for (const [x,z,rx,rz] of [[53,31,20,19],[58,7,17,18],[50,-13,15,12],[37,-30,10,9],[-64,25,11,15],[-52,42,16,12]]) {
    mound(b, x, z, rx, rz, [[0.88,1.01,lagoon],[0.68,1.42,shoal],[0.56,2,kelp],[0.32,2.8,reef(0xc69e7c),0,0,0.5]], { peak: 0.3, rough: 0.28 })
    for (let i = 0; i < 5; i++) bommie(b, x+rx*(r()-0.5), z+rz*(r()-0.5), 1.9+r()*2, 1.6+r()*2.8, pick(colors,r), 0.6)
  }
  surf(b, 56, -30, 43, 4, 17, 0.8, 3); surf(b, -42, -39, 38, -3, -9, 0.59)
}

function blueHole(b) {
  sea(b, 86, 76, lagoon, mint, 236, 54)
  const rim = (a,r) => [r * 1.09 * cos(a), -r * sin(a)]
  // The circular sinkhole cuts through a wide, irregular atoll platform.
  // Nested sloping ledges take the colour from celadon to deep cobalt.
  shoalRing(b, rim, [[69,0.35,null,3],[63,0.91,shoal,4],[56,1.8,kelp,3],[51,2.6,reef(0xafb988),2.6],
    [46,2.35,cay,2.1],[42,1.91,shoal,1.4],[39,1.84,mint,1.1],[37,1.72,water(0x098491),0.7],
    [35,1.62,water(0x0b517b),0.3],[34,1.42,water(0x0c3566)],[33.4,0.3,water(0x092351)]], 108)
  // Extend the dark pool to the slightly elliptical shelf edge.
  b.at(0,0,0,0, () => b.post(water(0x081d46),0,0,0,34,34,1.28,96), [1.09,1,1])
  const r = rng(526)
  for (let i = 0; i < 62; i++) {
    const a = i*TAU/62, [x,z] = rim(a,46+r()*10)
    bommie(b, x, z, 2.1+r()*2.6, 1.6+r()*2.4, pick([cay,kelp,reef(0xc49b78),shoal], r), 0.58)
  }
  for (let i = 0; i < 15; i++) ripple(b, (r()-0.5)*39, (r()-0.5)*45, 4+r()*8, 0.47, 0.21, water(0x17426d), 1.28)
  surf(b, -11, -58, 60, -6, -6, 0.78); surf(b, 36, 54, 41, 5, -12, 0.68)
}

function maldives(b) {
  sea(b, 94, 67, water(0x108eaf), water(0x40b8c5), 78, 42)
  const arc = (u,v) => [u, v*(1-0.22*u) + 0.52*u*u - 0.19*u]
  mound(b, -8, 2, 73, 42, [[0.92,0.84,lagoon],[0.87,1.02,shoal],[0.81,1.11,water(0x8fe2d9)],[0.75,1.18,lace],
    [0.72,1.45,cay],[0.63,2.12,shell],[0.46,2.91,sand,-5,2],[0.39,3.36,scrub,-8,2],[0.32,3.8,jungle,-10,2]],
  { n: 68, warp: arc, peak: 0.46, rough: 0.036 })
  // The sand spit bends away from the much denser, leeward coconut grove.
  mound(b, 37, 9, 39, 14, [[0.91,0.92,shoal],[0.76,1.22,lace],[0.7,1.62,shell],[0.48,2.06,sand]],
    { warp: (u,v) => [u, v*(1-0.46*u)+0.78*u], peak: 0.21, rough: 0.05, n: 44 })
  grove(b, 55, 24, -16, 4, 23, 11, 2.6, 5)
  const r = rng(719)
  for (let i = 0; i < 19; i++) {
    const a = i*2.4, q = Math.sqrt((i+1)/19)
    palm(b, -16+q*cos(a)*28, 4+q*sin(a)*15, 2.1, 10+r()*10, 6*q*cos(a), a)
  }
  palm(b, 17, 2, 1.5, 11, 5.2, 2.3); palm(b, 24, 4, 1.5, 9.5, 4, 1.8)
  for (let i = 0; i < 15; i++) bommie(b, -37+i*6.8, -39 + 5*sin(0.7*i), 1.9+r()*2, 1+r()*0.75, i%3 ? shoal : kelp)
  surf(b, -19, -36, 95, -9, -5, 0.64, 3); surf(b, 44, -15, 47, -3, 10, 0.54)
}

// Deeply fluted forested karst islands. Subsidiary ribs share the same
// emergent limestone apron, keeping the crags part of a single land mass.
function karst(b, x, z, rx, rz, h, lean, seed, ribs = 4) {
  const stone = rock(0x918d7b), pale = rock(0xbbb198), r = rng(seed)
  const warp = (u,v,a) => [u * (1+0.07*sin(8*a)),v*(1+0.065*cos(7*a))]
  mound(b, x, z, rx, rz, [[0.97,1.4,basalt],[0.91,2.8,pale],[0.79,h*0.41,stone,0.4*lean,0,1.7],
    [0.65,h*0.62,jungle,0.55*lean,1,h*0.069],[0.5,h*0.8,fir,0.8*lean,1,h*0.086],[0.21,h*0.94,jungle,lean,2,h*0.038]],
  { n: 26, rough: 0.18, peak: h*0.07, warp })
  for (let i = 0; i < ribs; i++) {
    const a = (i+0.5) * PI / ribs, f = 0.24+r()*0.29, H = h*(0.36+0.49*r()), X = x+rx*0.56*cos(a), Z = z-rz*0.53*sin(a)
    mound(b, X, Z, rx*f, rz*f, [[0.85,H*0.25,stone],[0.69,H*0.55,i%2 ? pale : slate,lean*0.32,2,H*0.045],
      [0.49,H*0.84,i%2 ? jungle : stone,lean*0.47,3,H*0.07],[0.25,H,scrub,lean*0.51,4]], { n: 12, peak: 1.4, rough: 0.21, p: 0.71 })
  }
  grove(b, seed*3, 6, x+lean, z+2, rx*0.16, rz*0.17, h*0.91, Math.max(3, h*0.12))
}

function haLong(b) {
  sea(b, 96, 73, water(0x358e82), water(0x76bab0), 43, 78)
  // Two overlapping chains leave a turning channel across the centre.
  karst(b, -62, 18, 22, 23, 43, 7, 441)
  karst(b, -42, 24, 21, 21, 66, -1, 477, 5)
  karst(b, -25, 28, 14, 14, 39, -5, 820, 3)
  karst(b, 10, 47, 27, 16, 38, 6, 830)
  karst(b, 39, 38, 22, 17, 54, -3, 371)
  karst(b, 61, -4, 21, 26, 62, -6, 312, 5)
  karst(b, 43, -9, 14, 16, 30, 5, 137, 3)
  karst(b, -43, -28, 19, 16, 27, -4, 411, 4)
  mound(b, -33, -29, 19, 9, [[0.93,0.94,shoal],[0.84,1.24,sand],[0.48,2.1,jungle]], { peak: 1.8, rough: 0.14 })
  for (const [x,z] of [[8,12],[13,-34],[-28,-49],[-58,-9],[47,-32]]) ripple(b, x,z,27,0.78,0.32,water(0xb8d9c7),level,1.2,-2.5)
}

// A beach in cross-section. Each line is a hand-set waterline in plan;
// its offsets give the dry sand, wet band, thin wash and shoaling water.
function beach(b, coast, bands, n = 64) {
  let prev
  for (const [dist,h,s] of bands) {
    const row = list(n+1, i => {
      const u = 2*i/n - 1, [x,z] = coast(u)
      return [x, h, z + dist*(1 - 0.26*u*u)]
    })
    if (prev) {
      strip(b,s,prev,row)
      for (const idx of [0,n]) {
        const [p,q] = idx ? [row[n],prev[n]] : [prev[0],row[0]]
        closeEdge(b,s,p,q)
      }
    }
    prev = row
  }
}

function seychelles(b) {
  sea(b, 87, 59, water(0x2aafba), mint, 935, 46)
  beach(b, u => [73*u, -10+9*sin(4.4*u)-7*u*u], [[42,0],[34,4,scrub],[21,3.6,sand],[5,1.91,shell],[0,1.07,cay],[-1.8,0.97,lace],[-9,0.86,shoal],[-17,0.55,mint]])
  const granite = rock(0xcca88e), pink = rock(0xe0bda1), grey = rock(0xaa8e7f)
  // Long rounded grooves run over the shoulders of the pink granite blocks.
  for (const [x,z,rx,rz,h,tilt] of [[-54,-6,25,23,26,4],[-34,-4,21,17,33,-7],[-26,-18,14,12,15,3],[-12,-11,11,9,10,-4],
    [50,0,18,16,19,6],[66,-10,12,12,12,-2],[32,1,8,7,7,-1]]) {
    const warped = (u,v,a) => { const f = 1-0.105*(0.5+0.5*sin(9*a))**4; return [u*f,v*f] }
    mound(b, x, z, rx, rz, [[0.96,1.8,grey],[1,h*0.39,granite,tilt*0.4,0,0.3],[0.93,h*0.67,pink,tilt*0.74,0,0.5],
      [0.71,h*0.91,granite,tilt,0,0.42],[0.37,h,pink,tilt,0,0.3]], { warp: warped, n: 56, p: 0.66, rough: 0.049, peak: h*0.057 })
  }
  grove(b, 84, 31, 16, 19, 31, 9, 1.3, 10)
  for (const [x,z,h,lean] of [[-18,15,19,-6],[-10,14,22,6],[-3,9,17,6],[9,17,25,-4],[20,12,15,-5],[36,19,20,7],[64,17,19,5]]) palm(b,x,z,1.2,h,lean,x)
  surf(b, 5, -20, 54, 5, 15, 0.68, 3); surf(b, -53, -32, 34, -3, -6, 0.87)
  rockfall(b, 722, 18, 51, -18, 37, 17, 4, [pink,granite,grey])
}

function whitehaven(b) {
  sea(b, 96, 71, water(0x279ebe), water(0x73ced4), 660, 43)
  // Hill Inlet's interleaving silica bars. Widen the outer bank of each curve
  // and let both tails return below water to keep each tidal channel open.
  function bar(x,z,rx,rz,y,bend,tilt) {
    mound(b,x,z,rx,rz,[[0.94,0.85,shoal],[0.88,1.04,water(0xa6e5dc)],[0.74,1.28,cay],[0.62,y,shell],[0.32,y+0.29,shell]],
      { warp: (u,v) => [u,v*(1-0.28*u) + (bend*sin(3.9*u) + tilt*u)/rz], n: 58, rough: 0.033, peak: 0.22 })
  }
  bar(-18,10,63,12,2.39,8,-7); bar(21,-10,60,10,2.05,-6,-2); bar(10,-31,68,9,1.66,8,5)
  bar(56,27,26,8,2.3,-4,-12); bar(-61,-19,20,7,1.8,3,7)
  beach(b, u => [73*u,32+6*cos(6*u)+3*sin(10*u)], [[25,0],[19,6,jungle],[11,4,turf],[4,2.6,shell],[0,1.3,shell],[-3,1,lace],[-6,0.38,shoal]])
  for (const [x,z,rx,h] of [[-60,36,21,18],[-28,46,26,23],[5,50,23,17],[36,40,17,10],[67,34,16,14]]) {
    mound(b, x, z, rx, 14, [[0.86,h*0.46,jungle],[0.53,h*0.82,scrub,0,1,1.3],[0.36,h,jungle,2,0,0.9]], { peak: 2, rough: 0.17 })
    grove(b, 80+x, 9, x, z, rx*0.3, 5, h-2.4, 6.7)
  }
  surf(b, -6, -47, 108, 6, 5, 0.74, 3)
}

function navagio(b) {
  sea(b, 93, 66, water(0x1669bd), water(0x489dd2), 356, 49)
  const white = rock(0xfff0d0), taupe = rock(0xcdaf83), pale = rock(0xe8cda3)
  beach(b, u => [61*u, 1-36*u*u], [[41,0],[36,5,pale],[21,3.8,shell],[4,1.7,sand],[0,1.1,shell],[-2,1.02,lace],[-9,0.87,mint],[-20,0.43,lagoon]])
  wall(b, [[-85,-14,44,21],[-73,-35,54,31],[-60,-30,62,38],[-46,3,68,46],[-30,20,65,50],[-7,26,60,52],[11,28,63,53],
    [33,20,68,48],[49,1,64,43],[64,-23,54,34],[77,-26,45,24],[85,-11,42,15]],
  [[0.97,1,scrub],[0.94,1.6,taupe],[0.82,-0.5,white],[0.75,0,pale],[0.71,0.1,taupe],[0.51,1.5,white],[0.42,1,pale],[0.33,1.4,white],[0.16,3,pale],[0.08,3.5,taupe],[0,6,white]], turf, 2, 2.2)
  for (const [x,z] of [[-53,-6],[51,-6],[-40,14],[34,17]]) rockfall(b, 100+x, 15, x, z, 12, 18, 5, [white,pale,taupe])
  // The low rusting hull on this particular beach is the scale cue.
  b.at(-1,1.55,10,17, () => {
    const rust = ['metal',0x92422c], deck = ['metal',0x603e2f]
    b.taper(rust,0,0,0,24,5.4,29,7.3,2.6); b.box(deck,0,2.58,0,27,0.17,6.6)
    b.floor(rust, [[13,-3.5],[18,-0.7],[18,0.6],[13,3.6]], 1.1, 2.1)
    for (const s of [-1,1]) b.box(rust,0,2.55,s*3.48,28,0.81,0.32)
    b.box(rust,-9,2.55,0,6,2.4,5.8); b.box(deck,-9.6,4.7,0,4.8,1.6,4.6)
    for (let i = 0; i < 4; i++) b.box(deck,-5+4*i,2.7,0,0.23,0.7,6.7)
  })
  surf(b, 2, -13, 81, 11, 1, 0.77, 3)
}

function mayaBay(b) {
  sea(b, 96, 73, water(0x1da7af), water(0x68d4cb), 420, 63)
  beach(b, u => [66*u,12-32*u*u+1.6*sin(6*u)], [[42,0],[32,5,jungle],[21,4.2,scrub],[13,3.8,shell],[0,1.31,sand],[-2,1.01,lace],[-11,0.84,shoal],[-18,0.5,mint]])
  karst(b, -67, -11, 18, 30, 66, 0, 916, 6)
  karst(b, -53, 26, 24, 23, 52, -6, 197, 5)
  karst(b, -25, 45, 28, 16, 29, 4, 927)
  karst(b, 49, 25, 27, 24, 70, 7, 152, 6)
  karst(b, 70, -5, 16, 28, 45, -2, 91)
  grove(b, 904, 23, 4, 36, 31, 8, 2.8, 11)
  for (const [x,z,h] of [[-32,21,11],[-25,27,15],[-10,29,12],[13,32,14],[26,25,11],[29,24,16]]) palm(b,x,z,2,h,4*sin(x),x)
  for (let i = 0; i < 3; i++) surf(b, -1, -17-5*i, 101-9*i, 22-4*i, -3, 0.56, 1)
  rockfall(b, 473, 14, -53,-18,15,32,3.7,[slate,lime,basalt])
}

function moher(b) {
  const flag = rock(0x645c54), shale = rock(0x413b37), pale = rock(0x96897a), meadow = moss(0x80a540)
  sea(b, 96, 58, water(0x305b74), water(0x58889b), 937, 74)
  // Successive promontories recede obliquely to the right. Dark shale
  // interleaves with narrow, projecting ledges of harder flagstone.
  wall(b, [[-85,-9,45,22],[-78,-22,54,30],[-69,-26,55,34],[-53,-20,53,39],[-43,-5,50,43],[-38,0,49,44],
    [-28,-9,47,44],[-11,-14,44,46],[-1,-10,42,45],[11,8,36,47],[18,10,35,46],[31,2,34,44],[44,5,32,42],
    [53,17,29,40],[70,13,26,34],[82,21,21,30]],
  [[0.977,0.5,meadow],[0.94,1,flag],[0.89,0,shale],[0.84,0.5,flag],[0.82,1,pale],[0.75,0,shale],[0.68,0.3,flag],
    [0.655,1.2,pale],[0.6,0.5,flag],[0.49,-0.5,shale],[0.42,1.5,flag],[0.387,2,pale],[0.29,1,flag],[0.23,1.1,shale],
    [0.19,2,pale],[0.09,2.4,flag],[0,5,shale]], meadow, 1.17, 1.88)
  for (const [x,z,w] of [[-62,-29,41],[-20,-15,28],[26,-4,30],[63,7,23]]) {
    rockfall(b, 172+x, 15, x,z,w,8,3.8,[flag,shale,slate]); surf(b,x,z-3,w+5,-3,3,1)
  }
  for (const [x,z,h] of [[-68,7,55],[-31,18,49],[22,27,35]]) {
    mound(b,x,z,16,10,[[0.83,h-0.7,meadow],[0.5,h+1.7,turf,1,0,0.82]], { peak: 0.98 })
  }
}

function boulders(b) {
  const granite = rock(0xc9ae96), biscuit = rock(0xe4cfb6), brown = rock(0x988676)
  sea(b, 73, 52, water(0x248da2), water(0x73c6cd), 260, 64)
  const strand = u => -8+6*sin(4*u)-7*u*u
  beach(b, u => [59*u, strand(u)], [[39,0],[33,7,scrub],[20,5,sand],[7,2.6,shell],[0,1.3,shell],[-4,0.96,lace],[-15,0.4,mint]])
  for (const [x,z,rx,rz,h] of [[-42,4,16,12,16],[-24,9,13,15,12],[21,18,21,12,13],[37,11,15,10,19],[53,3,13,9,10],
    [37,-8,8,11,9],[45,-21,14,9,8],[-46,-11,11,10,9],[-38,-19,8,7,6],[-29,-15,6,6,5],[-5,17,9,8,8]]) {
    mound(b,x,z,rx,rz,[[0.97,1.5,brown],[1,h*0.52,granite],[0.83,h*0.83,granite,1,0,0.26],[0.47,h,biscuit,1.4,0,0.37]],
      { n: 24, p: 0.83, rough: 0.042, peak: 0.08*h })
  }
  grove(b, 124, 11, 0, 22, 14, 6, 2, 7)
  surf(b, 4,-16,48,3,7,0.62,3); rockfall(b, 523, 24, -45,-24,24,14,4,[brown,granite])
  // African penguins along Foxy Beach, in loose family groups.
  const black = ['plain',0x202129], white = ['plain',0xfffcf2], r = rng(731)
  for (const [x,z,n] of [[-12,-6,9],[3,4,5],[19,4,7],[-24,-10,4]]) {
    for (let i = 0; i < n; i++) {
      const X=x+r()*8-4, Z=z+r()*5-2, u=X/59, dist=(Z-strand(u))/(1-0.26*u*u)
      const ground = dist<7 ? 1.3+1.3*dist/7 : 2.6+2.4*(dist-7)/13
      b.at(X,ground,Z,r()*240-120, () => {
        b.ball(black,0,0.49,0,0.37,6,1.63); b.ball(white,0,0.5,-0.14,0.302,5,1.56)
        b.ball(black,0,1.04,-0.11,0.252,5); b.beam(black,[0,1.06,-0.23],[0,1,-0.53],0.101)
        for (const d of [-1,1]) b.beam(black,[d*0.26,0.73,0],[d*0.47,0.27,0.1],0.12,0.18)
      })
    }
  }
}

function napali(b) {
  const rufous = red(0x9a583b), green = moss(0x547b35)
  sea(b, 96, 63, water(0x1d7197), water(0x519fb1), 81, 56)
  beach(b, u => [73*u,-15+5*sin(5*u)+9*u], [[41,0],[31,7,jungle],[12,3,ochre],[0,1.2,sand],[-2,1.06,lace],[-11,0.32,mint]])
  // Deep pleats on the Kalalau coast: sharp spurs extend seaward from
  // a connected back ridge. Each spur has a slightly different rake.
  divide(b, [[-84,3,34,20],[-69,5,51,33],[-48,8,59,39],[-37,9,65,41],[-24,8,71,41],[-13,14,57,44],[1,20,45,44],
    [9,20,38,45],[22,17,54,46],[48,13,71,43],[64,9,56,35],[83,1,38,22]],
  rufous,green,Infinity,27)
  for (const [x,z,rx,len,h,drift] of [[-74,-6,12,22,47,8],[-57,-1,12,31,60,8],[-40,-4,10,32,64,5],[-28,-1,13,32,74,7],
    [-14,3,11,23,60,8],[21,11,13,22,55,3],[35,8,10,24,69,8],[53,3,15,28,73,-4],[65,3,11,25,60,-6],[77,0,10,20,40,-5]]) {
    mound(b,x,z-3,rx*.74,len,[[0.87,0.12*h,rufous,0,1,3],[0.71,0.27*h,green,drift*0.19,5,5],
      [0.49,0.43*h,green,drift*0.52,len*0.44,6],[0.14,h*.61,scrub,drift,len*0.67,2]],
    { n: 22, rough: 0.23, p: 1.18, peak: 1.7 })
  }
  grove(b, 913, 18, 1, 1, 16, 7, 2, 7)
  for (let i = 0; i < 6; i++) palm(b, -7+i*3, -6+1.1*cos(i),1.6,8+3*sin(i),2.7*sin(2*i),i)
  surf(b,-33,-32,79,-3,7,1.3,3); surf(b,43,-17,64,1,-7,1.1,3)
}

// ---- Lakes ----------------------------------------------------------------

function bled(b) {
  sea(b, 94, 69, water(0x288e93), water(0x75b9ad), 45, 80)
  const stone = rock(0xe4ddca), ivory = ['plaster',0xfff0cc], tiles = ['tiles',0xb65738], roof = ['patina',0x48645f]
  // Bled Island: terraced perimeter, a broad landing at the foot of the
  // south stair and two distinct steeples above a ring of mature trees.
  mound(b, -6, 2, 43, 30, [[0.98,1.28,stone],[0.94,1.94,turf],[0.85,3.8,moss(0x5c8c42)],[0.7,7.3,jungle],
    [0.61,8.64,stone],[0.58,9,turf],[0.44,9.3,scrub]], {
    n: 46, rough: 0.065, peak: 0.18,
    // Recess the contour under the rising stair, retaining trees on both sides.
    warp: (u,v,a,r) => [u,v*(1-Math.min(0.47,Math.max(0,0.93-r)*1.57)*Math.max(0,sin(a))**12)],
  })
  for (const [x,z,n,rx,rz,h] of [[-32,3,17,7,15,12],[21,4,22,10,14,14],[-9,20,19,17,5,14],[-23,-13,10,4,7,12],[13,-13,9,5,6,9]]) {
    grove(b,x+128,n,x,z,rx,rz,2,h)
  }
  b.box(stone,-5,0,-28,11,1.65,7)
  for (let i=0; i<26; i++) b.box(stone,-5,0,-25+i*0.68,6.1,1.8+i*0.303,0.72)
  for (const d of [-1,1]) {
    b.beam(stone,[-5+3*d,2.1,-25],[-5+3*d,10,-7.2],0.47)
    for (let j=0; j<6; j++) b.box(stone,-5+3*d,1.3+j*1.52,-25+j*3.49,0.55,0.95,0.55)
  }
  b.box(ivory,-5,8,2,11,9,19); b.taper(tiles,-5,17,2,12.4,20.6,0.7,16.3,5.3)
  b.post(ivory,-5,8,11,4.2,4.2,8.2,8); b.post(tiles,-5,16.2,11,4.7,0,4.4,8)
  b.box(ivory,7,8,4,7.4,6.8,11); b.taper(tiles,7,14.8,4,8.4,12.4,0.5,9,3.4)
  for (const [x,z,h,w] of [[-13,1,25,5.2],[-5,-6,16,3.6]]) {
    b.box(ivory,x,8,z,w,h,w)
    b.at(x,8+h,z,0, () => {
      b.ring(4, () => {
        b.box(['dark',0x403029],0,-4,-0.502*w,w*0.31,2.9,0.22)
        b.box(stone,0,-4,-0.53*w,0.19,2.9,0.16)
      })
      b.box(stone,0,-0.6,0,w*1.12,0.68,w*1.12)
      b.turned(roof,0,0,0,[[w*0.87,0],[w*0.44,1.8],[w*0.54,3.7],[w*0.37,5],[0.06,w*2.6]],4,{flat:true,turn:PI/4})
      b.post(['gold',0xf3cb67],0,w*2.6-0.1,0,0.1,0.1,1.5,6)
    })
  }
  for (const d of [-1,1]) for (let j=0; j<4; j++) b.box(['dark',0x4c4941],-5+d*5.49,12,-4+j*4,0.14,3,1.5)
  for (const [x,z] of [[-56,6],[41,14]]) {
    mound(b,x,z+32,28,12,[[0.83,6,fir],[0.42,11,jungle,2,1,2]], { peak: 4 })
    grove(b,75+x,13,x,z+25,19,4,1,12,true)
  }
}

// Ridge stations alternate peaks and cols. A single folded surface keeps the
// connecting saddles visible. Snow collects in the lee of projecting ribs.
function divide(b, ridge, flank, foot, snowline, width = 23) {
  const first=ridge[0][0]-9, last=ridge.at(-1)[0]+9
  const n=128, m=38, points=[], indices=[], colors=[]
  const bed=new THREE.Color(flank[1]), low=new THREE.Color(foot[1]), frost=new THREE.Color(0xf1f6fc)
  const tropical=flank[0]==='red-strata', jitter=noise(7837+first)
  const edge=t=>Math.max(0,Math.min(1,t))
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++) {
    const x=mix(first,last,i/n), u=(j-24)/(j<24?24:14), q=1-abs(u)
    let k=1
    while(k<ridge.length-1 && ridge[k][0]<x)k++
    const a=ridge[k-1], c=ridge[k], t=edge((x-a[0])/(c[0]-a[0]))
    const station=i=>mix(a[i],c[i],t), crest=station(1)+4.8, h=station(2)
    const rift=x+4*jitter(x/17,u*2)+u*4, face=jitter(rift/6,u*2), streak=jitter(rift/2.5,u*4)
    const spur=face*3.1+streak*1.93+1.37*jitter(x,u*17)
    const base=crest-width+spur*1.14+sin(.24*x)*2
    const z=u<0?mix(base,crest,q):mix(station(3),crest,q)
    const taper=edge(Math.min(i,n-i)/8)
    const height=Math.max(0,h*(1-abs(u)**(1.16+.23*face))+spur*q+2.3*jitter(x/3,u*13)*q)*taper
    points.push(x,height,z)
    const bands=height+7*face+6*streak+3*jitter(x,u*9)
    const cover=tropical ? .38+streak*.65+.26*face+.22*q : (snowline*.42-bands)/11
    const tone=bed.clone().lerp(low,edge(cover))
    const cap=edge((bands-snowline+4)*.13)
    colors.push(...tone.lerp(frost,cap).multiplyScalar(.88+.21*streak+.16*face).toArray())
    if(i && j) {
      const d=j*(n+1)+i
      // Two triangles at opposite corners lie entirely at grade.
      if(i!==1 || j!==1)indices.push(d-n-2,d-1,d-n-1)
      if(i!==n || j!==m)indices.push(d-n-1,d-1,d)
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  b.add(geo,flank[0])
}

function moraine(b) {
  const quartz = rock(0xa6a7a4), scree = rock(0x818583)
  sea(b, 96, 71, water(0x149cb1), water(0x68d0d5), 117, 84)
  // Valley of the Ten Peaks. Snow persists in the couloirs, and a rough
  // rockpile juts into the near end of the intensely turquoise lake.
  const ridge = [[-83,24,46,34],[-70,19,62,39],[-64,25,47,45],[-53,23,71,49],[-46,30,51,53],[-39,29,60,55],
    [-34,31,48,57],[-26,32,63,59],[-21,32,52,60],[-13,36,70,62],[-5,37,48,61],[1,38,53,63],[8,37,44,63],
    [19,35,65,61],[24,32,47,58],[32,29,60,56],[39,25,46,53],[51,21,72,48],[58,19,49,47],[72,10,58,40],[83,6,39,29]]
  divide(b,ridge,quartz,fir,50,21)
  for (const [x,z,rx,rz,h] of [[-58,23,26,17,35],[-26,32,22,14,28],[22,31,28,12,29],[57,17,19,25,33],[72,-9,14,28,24]]) {
    mound(b,x,z-7,rx,rz,[[0.86,h*0.31,fir],[0.61,h*0.7,scree,2,3,1.6],[0.26,h,quartz,4,4,3]], { p: 1.26, peak: 3, rough: 0.19 })
    grove(b,100+x,29,x,z-7-0.68*rz,rx*0.78,rz*0.32,1,10,true)
  }
  mound(b,-54,-21,28,32,[[0.88,3,quartz],[0.51,10,scree,0,3,1]], { peak: 3, rough: 0.18 })
  rockfall(b,223,51,-51,-25,49,37,10,[slate,quartz,scree,rock(0xb7af9c)])
  grove(b,92,16,-61,-19,7,15,6,18,true)
  for (let i=0; i<4; i++) b.beam(['wood',0x9e8665],[-40+i,2.8,-18-i*1.4],[-14+i,0.61,-26-i],1,0,7)
}

function plitvice(b) {
  const travertine = rock(0xcbc697), wet = rock(0x8e8764), clear = water(0x27ad9c)
  sea(b, 86, 67, water(0x208e92), water(0x69c7b6), 389, 54)
  const autumn = [0x9f4d28,0xd58432,0xc0ad4a,0x899635,0x6a872e,0x4c7331]
  const bend = x => 0.004*x*x + 5.2*sin(x*0.096)
  for (const [z,y,to,depth,jets] of [[15,14,7,31,[[-46,7],[-34,11],[1,13],[15,9],[41,7]]],[-23,7,level,41,[[-31,9],[-21,5],[8,6],[17,6],[33,8]]]]) {
    wall(b,list(51,i => { const x=(i-25)*2.65; return [x,z+bend(x),y,z+depth+0.5*bend(x)] }),
      [[0.83,0.3,jungle],[0.63,1.2,travertine],[0.48,1.1,wet],[0,2.5,scrub]],clear,0.53)
    for (const [x,w] of jets) plunge(b,x,w,y+0.12,z-0.3,to,4,{ arc: u => bend(x+u), foam: 0.52, grain: 1.07, tint: 0x84e1ce })
    for (const x of [-55,-10,26,54]) {
      mound(b,x,z+bend(x)+1,9,6,[[0.97,y-1,wet],[0.62,y+1,scrub]],{ peak: 0.71 })
      grove(b,185+x+z,4,x,z+bend(x)+1,5,3,y-1,7,false,autumn)
    }
  }
  for (const d of [-1,1]) {
    mound(b,62*d,7,17,44,[[0.84,8,travertine],[0.62,16,jungle],[0.3,21,scrub,0,4,2]],{ peak: 2, rough: 0.19 })
    grove(b,389+d,21,62*d,7,11,31,10,16,false,autumn)
  }
  // A low timber walk follows the lower dam with intermittent pairs of piles.
  for (let i=0; i<65; i++) {
    const x = -52+1.6*i, z = -32+6*sin(0.081*x), t = 0.48*cos(0.081*x)
    b.at(x,0,z,Math.atan(t)*180/PI, () => {
      b.box(['wood',0xbf985b],0,1.61,0,1.54*Math.hypot(1,t),0.25,2.8)
      b.box(['wood',0x926943],0,1.32,0,1.9,0.31,1.9)
      if (i%3===0) for (const d of [-1,1]) b.post(['wood',0x664a2b],0,0,d,0.21,0.21,1.7,6)
    })
  }
}

function deadSea(b) {
  const salt = frost(0xfffcf4), crystal = ice(0xdef7f4), tan = red(0xd0a47c)
  sea(b, 92, 63, water(0x41b6bb), water(0x9bdcd5), 888, 61)
  wall(b,[[-79,24,21,32],[-64,22,24,39],[-31,26,18,46],[-13,31,22,53],[5,30,15,52],[18,26,21,48],[37,25,17,42],[61,18,26,37],[79,21,20,28]],
    [[0.9,0,tan],[0.82,1,rock(0xf6daab)],[0.6,2,ochre],[0.44,3,tan],[0.37,5,lime],[0.17,8,ochre],[0,14,tan]],tan,1.24)
  beach(b,u=>[76*u,5+4*sin(6*u)+4*cos(11*u)],[[24,0],[18,4,ochre],[9,2.9,lime],[6,2.7,salt],[2,1.7,crystal],[0,1.61,salt],[-5,1.3,crystal],[-7,0.56,mint]])
  const r=rng(257)
  // Rounded salt polygons curl around pockets of brine.
  for (const [x,z,rx,rz] of [[-48,-11,21,11],[-20,-21,18,13],[6,-8,13,9],[41,-15,21,17],[12,-34,11,7],[-53,-35,7,6]]) {
    const shape = (a,q) => [x+rx*q*power(cos(a),0.71),z-rz*q*power(sin(a),0.71)]
    shoalRing(b,shape,[[1.19,0.1,null,0.11],[1.08,1.3,crystal,0.07],[0.91,2.6,salt,0.09],[0.72,2.29,salt,0.11],[0.66,1.2,crystal,0.08],[0.57,0.5,water(0xb8ece0),0.1]],36)
    for (let j=0; j<14; j++) {
      const [X,Z] = shape(j*TAU/14,0.9+r()*0.13)
      b.ball(salt,X,1.95,Z,1.32+r()*1.8,6,0.53)
    }
  }
  rockfall(b,327,39,34,2,72,15,3.5,[salt,salt,crystal])
}

function baikal(b) {
  const aqua = ice(0x77cde2), glass = ice(0xb4e4eb), deep = ice(0x307fa6)
  sea(b, 92, 68, ice(0x397d9c), ice(0x67aac7), 611, 31)
  // Tectonic pressure buckles lake ice into a linear field of translucent-
  // coloured, tilted plates. Individual cracks branch out on both sides.
  const r = rng(833)
  const ridge = x => 7*sin(x*0.062) + 0.27*x
  for (let j=0; j<69; j++) {
    const x = (r()-0.5)*144, z = ridge(x)+(r()-0.5)*21
    const h = 3+r()*15*(1-abs(x)*0.007), w=1.8+r()*4, dx=h*(r()-0.5)*1.12, dz=2+r()*4
    mound(b,x,z,w,w*0.42,[[0.98,h*0.47,pick([aqua,deep,glass],r),dx*0.43,dz*0.44,0.24],
      [0.84,h,pick([aqua,blue,glass],r),dx,dz,0.17*h],[0.77,h+0.29,snow,dx,dz,0.17*h]], { p: 0.29, n: 8, peak: 0.1, rough: 0.1 })
  }
  for (let j=0; j<31; j++) {
    const x = (r()-0.5)*112, d = j%2 ? 1 : -1, z = ridge(x), dx = (r()-0.5)*27
    const path = list(7,i => [x+dx*i/6+1.87*sin(i+j),level-0.04,mix(z,d*(40+r()*11),i/6)])
    b.bar(j%4 ? glass : snow,path,0.08+r()*0.19,5)
    b.bar(glass,[path[3],[path[3][0]+d*8,level-0.04,path[3][2]+d*4]],0.13,5)
  }
  rockfall(b,514,31,18,-12,105,19,4,[blue,glass,snow])
  mound(b,-50,33,26,14,[[0.84,6,slate],[0.58,12,rock(0x908278),0,1,2.4],[0.41,12.8,snow,0,1,2.4]],{peak:3})
  grove(b,47,14,-53,33,9,6,9,12,true)
}

function titicaca(b) {
  const reed = ['wood',0xe8be64], straw = ['wood',0xf4d983], root = ['wood',0x946028]
  sea(b, 91, 67, water(0x245d91), water(0x6292be), 621, 80)
  // The Uros wetland: several rafts of bound totora roots with distinct
  // thatched shelters. Stagger the fringes so the water lanes stay clear.
  for (const [x,z,rx,rz,n] of [[-35,9,35,23,4],[32,23,23,17,3],[35,-22,27,15,2]]) {
    mound(b,x,z,rx,rz,[[0.97,1.4,root],[0.95,2.04,reed],[0.81,2.32,straw]],{n:32,p:0.61,rough:0.05,peak:0.07})
    for (let i=0; i<n; i++) b.at(x+rx*1.22*(i/(n-1)-0.5),2.02,z+rz*(i%2 ? 0.21 : -0.07),10*sin(i+z), () => {
      b.box(reed,0,0,0,7,4.8,7.3); b.taper(straw,0,4.68,0,8.7,9,1.2,6,5.1)
      b.box(root,0,0.21,-3.69,2.1,3.4,0.25)
      for (let j=0; j<8; j++) b.beam(reed,[-3.9+j*1.1,4.7,-4.47],[-0.5+j*0.14,9.77,-2.97],0.14)
    })
    for (let j=0; j<18; j++) {
      const a = j*TAU/18, X = x+rx*cos(a)*0.98, Z = z+rz*sin(a)*0.98
      for (let k=-1; k<=1; k++) b.beam(k ? reed : straw,[X,0.44,Z],[X+1.2*k,3.23+1.8*cos(j+k),Z+sin(k+j)],0.26,0.4)
    }
  }
  // A reed canoe drawn up to the raft; both prows sweep upwards.
  for (const d of [-1,1]) {
    const path = list(17,i => [(i-8)*1.5-19,1.1+4.9*((i-8)/8)**6,-16+d*(0.62+1.08*sin(i*PI/16))])
    b.bar(reed,path,0.93,8)
  }
  b.box(straw,-19,0.51,-16,19,1,3.5)
  const r = rng(322)
  for (let j=0; j<19; j++) {
    const x = -66+7.13*j, z = 41+3*sin(j)
    for (let i=0; i<13; i++) b.beam(i%2 ? reed : scrub,[x+r()*3,0.32,z],[x+r()*6-1.5,3+r()*7,z+1.9*sin(i)],0.32,0.4)
  }
}

function hillier(b) {
  const pink = water(0xf594a5), salt = frost(0xffe6dc)
  sea(b, 96, 70, water(0x197ba2), mint, 683, 65)
  // A narrow strip of dunes separates the saline pink lagoon from the
  // Southern Ocean. The salt strand follows its kidney-shaped margin.
  const kidney = (u,v) => [u,v*(1+0.17*u) + 0.18*sin(u*4)]
  mound(b,0,8,88,49,[[0.97,1.2,mint],[0.94,1.6,shell],[0.91,2.7,sand],[0.85,4.5,scrub],[0.76,3.9,jungle],
    [0.72,2.9,sand],[0.67,2.6,salt],[0.63,2.52,water(0xfac1c1)],[0.52,2.51,pink],[0.28,2.5,pink]],
  { n: 78, warp: kidney, p: 0.8, rough: 0.047 })
  const r = rng(231)
  for (let i=0; i<74; i++) {
    const a=TAU*i/74, q = 0.755 + r()*0.12, [u,v]=kidney(power(cos(a),0.8)*q,power(sin(a),0.8)*q)
    const x=88*u, z=8+49*v, color = pick([scrub,jungle,moss(0x5c8c42),fir],r)
    mound(b,x,z,3+r()*4,3+r()*3,[[0.8,4.8,color],[0.47,5.8+r()*2,color,0,0,0.63]],{ n:9,peak:1.04,rough:0.24 })
  }
  for (let i=0; i<22; i++) {
    const u = (r()-0.5)*0.95, [x,z] = kidney(u,(r()-0.5)*0.61)
    ripple(b,x*88,8+z*49,4+r()*8,0.7,0.16,water(0xffc7cf),2.5)
  }
  surf(b,-7,-45,109,-6,1,0.93,3)
}

function pangong(b) {
  sea(b, 96, 66, water(0x1767a6), water(0x5c99c5), 787, 88)
  const warm = rock(0xb78356), shadow = rock(0x8e6959), violet = rock(0x847481)
  divide(b,[[-81,11,35,27],[-68,16,38,38],[-53,19,31,46],[-36,23,45,51],[-20,21,36,55],[-10,28,38,57],[1,28,28,58],
    [20,29,33,57],[33,27,45,55],[51,19,41,49],[62,21,49,46],[70,16,39,39],[84,6,42,26]],
  violet,warm,42,18)
  for (const [x,z,r,h] of [[-62,13,23,32],[-30,21,17,36],[-11,24,16,24],[27,23,18,28],[43,19,18,31],[68,12,19,29]]) {
    mound(b,x,z,r,18,[[0.91,5,ochre],[0.69,0.42*h,warm,3,4,2],[0.43,0.71*h,shadow,5,7,2.4],[0.18,h,violet,7,9,1.4]], { rough: 0.18, p: 1.39, peak: 1.1 })
  }
  // The low gravel tongue at the Ladakh end separates a pale turquoise
  // shallows from the deeper ultramarine strip beyond it.
  mound(b,-18,-29,66,21,[[0.95,0.81,lagoon],[0.9,0.95,mint],[0.78,1.13,shoal],[0.7,1.47,lime],[0.62,2.4,sand],[0.39,3.1,rock(0xc3a17f)]],
    { warp: (u,v) => [u,v*(1-0.76*u)+0.4*u+0.19*sin(u*PI)], n:54, peak:0.67, rough:0.044 })
  rockfall(b,812,45,-49,-31,47,23,4.2,[slate,shadow,warm,lime])
}

// ---- Fiords, tidewater ice and valley glaciers -----------------------------

function milford(b) {
  sea(b, 96, 80, water(0x255569), water(0x569098), 999, 84)
  const gneiss = rock(0x6a7375), wet = rock(0x3f5154), forest = moss(0x235541)
  // Looking up the sound between steep opposing walls; the two banks
  // have different cross sections and leave a continuous deep-water reach.
  divide(b,[[-68,37,29,53],[-54,41,38,61],[-33,46,57,65],[-13,54,33,69],[0,56,28,69],[13,52,48,70],[36,49,39,68],[62,29,27,51]],gneiss,forest,42)
  for (const [x,z,rx,rz,h,dx,dz] of [[-71,-20,17,39,42,3,14],[-60,5,27,39,83,4,8],[-44,19,19,23,52,-7,8],
    [-39,36,22,18,42,-7,6],[48,34,25,24,64,5,6],[63,-4,23,38,73,3,17],[69,-39,18,21,32,1,6]]) {
    mound(b,x,z,rx,rz,[[0.91,0.2*h,forest],[0.74,0.46*h,fir,dx*0.4,dz*0.29,3],[0.55,0.62*h,wet,dx*0.6,dz*0.53,4],
      [0.39,0.77*h,gneiss,dx*0.81,dz*0.76,3],[0.17,0.92*h,slate,dx,dz,2],[0.09,h,h>57 ? snow : gneiss,dx,dz,1]],
    { n: 28, p: 1.24, peak: 2.4, rough: 0.19 })
  }
  wall(b,[[27,22,27,44],[34,19,36,45],[42,19,36,45],[55,14,39,43]],
    [[0.91,1,fir],[0.59,2,wet],[0.34,2,slate],[0,6,forest]],fir,1.12)
  fall(b,37,3.8,[[36.1,18.3],[34,17],[23,14],[19,12,1.24,-1],[level,8,2.1,-3]],{ foam:0.68,grain:0.46 })
  for (const [x,z,dx,dz] of [[-55,-22,12,13],[-34,21,7,9],[50,-11,11,26],[63,-42,10,11]]) grove(b,173+x,14,x,z,dx,dz,0,11,true)
  // The sheltered foreshore at the head of the fiord.
  mound(b,-34,-56,31,12,[[0.88,1.6,slate],[0.52,2.41,moss(0xae9b4e)]],{peak:0.49})
  rockfall(b,723,28,-35,-50,41,12,3.7,[gneiss,slate,wet])
}

function geiranger(b) {
  sea(b, 96, 66, water(0x256774), water(0x68979d), 970, 66)
  const grey = rock(0x87908a), face = rock(0x676863), stain = rock(0x4f5655)
  wall(b,[[-84,-4,45,19],[-72,-3,57,34],[-60,8,55,43],[-43,11,63,46],[-28,14,72,48],[-18,14,72,50],[-11,14,72,54],
    [6,14,72,53],[22,14,72,52],[41,7,67,47],[51,5,73,46],[67,-6,57,39],[78,-13,50,21]],
  [[0.94,0.3,fir],[0.83,0.6,grey],[0.71,0.3,face],[0.59,2,stain],[0.48,2.2,face],[0.41,3.4,fir],[0.32,3.2,stain],[0.21,4,grey],[0.11,5,jungle],[0,10,fir]],fir,1.85,2.15)
  // The seven separate falls cross an oblique shelf before the fjord.
  for (const [x,w,k] of [[-26,1.2,-4],[-20,2.9,-2],[-13,3.7,0],[-5,1.9,-1],[2,1.48,2],[10,2.8,1],[19,1.4,3]]) {
    fall(b,x,w,[[72.1,13.3],[71,12],[51,10,0.96,k*0.4],[36,8,1.25,k*0.6],[30,5,2,k],[20,3,1.2,k+1],[level,-1,1.9,k+1]],{ grain:0.43,foam:0.67 })
  }
  for (const [x,z,r,h] of [[-68,-1,19,45],[-49,9,15,51],[36,9,12,46],[58,3,18,49],[72,-19,14,34]]) {
    mound(b,x,z,r,r*1.12,[[0.9,h*0.34,jungle],[0.67,h*0.62,face,0,4,2],[0.31,h,grey,1,8,2.6]],{peak:2.4,rough:0.23})
    grove(b,82+x,10,x,z-r*0.84,0.64*r,r*0.36,0,11,true)
  }
  grove(b,180,22,-11,30,27,11,71,7,true)
  mound(b,-52,-38,26,13,[[0.93,2,grey],[0.56,6,fir]],{ peak:3 })
  grove(b,325,26,-52,-38,18,8,3,13,true)
}

const aquaIce = ice(0x6fbada), coldIce = ice(0x4593b6), milkIce = ice(0xc8edf7)

// Calved blocks, heavily undercut near the water. Use a skewed plan and a
// windward slope across the cap to distinguish the different ages of ice.
function berg(b, x, z, rx, rz, h, dx, seed, n = 14) {
  const r = rng(seed), s = pick([blue,milkIce,ice(0xa6e4ee)],r)
  mound(b,x,z,rx,rz,[[0.86,0.19*h,coldIce],[1,0.31*h,aquaIce,0,0,h*0.052],[0.81,0.6*h,s,dx*0.48,0.4,0.13*h],
    [0.58,0.86*h,milkIce,dx,0.7,0.12*h],[0.44,h,snow,dx,0.9,0.11*h]],
  { n, p: 0.36+r()*0.49, rough: 0.16, peak: h*0.08 })
}

function moreno(b) {
  sea(b, 96, 63, water(0x4e91a4), water(0x80b5c3), 977, 57)
  const end = x => 0.003*x*x - 9 + 3.8*sin(0.13*x) + 1.7*cos(0.47*x)
  const r = rng(153)
  const front = list(81,i => { const x=(i-40)*2.12; return [x,end(x),32+5.4*sin(0.19*x)+8*r(),45-0.0026*x*x] })
  wall(b,front,[[0.91,0.37,snow],[0.7,1,milkIce],[0.63,0.86,blue],[0.44,0.47,milkIce],[0.33,1.2,blue],[0.19,1.7,aquaIce],[0.12,0.2,coldIce],[0,2.5,blue]],snow,1.2)
  // Longitudinal seracs widen towards the calving front; deeper blue shows
  // in the spaces between adjacent towers of the glacier.
  for (let i=0; i<43; i++) {
    const x=(i-21)*3.94, z=end(x)-0.58, h=24+19*r(), dx=(r()-0.5)*5, w=1.42+r()*1.97
    mound(b,x,z,w,4+r()*2,[[0.79,h*0.21,coldIce],[0.95,h*0.44,aquaIce,dx*0.29,0,2],
      [0.76,h*0.81,i%3 ? blue : milkIce,dx*0.87,1,2.6],[0.57,h,milkIce,dx,2,2.7],[0.4,h+1.3,snow,dx,2,2.4]],{n:9,p:0.56,rough:0.18,peak:1})
  }
  for (let i=0; i<39; i++) {
    const x=(r()-0.5)*146, z=11+20*r(), h=36+11*r()
    mound(b,x,z,3+3*r(),8+r()*4,[[0.67,h-4,blue,1,0,1.6],[0.34,h,snow,1.6,0,2]],{n:10,p:0.62,foot:18,peak:2.2})
  }
  for (const [x,z,rx,rz,h,dx] of [[-53,-26,9,7,8,-2],[42,-31,11,6,7,1],[57,-11,7,5,10,2],[-6,-38,6,5,5,-1]]) berg(b,x,z,rx,rz,h,dx,x+77)
  rockfall(b,53,41,0,-33,122,36,3.8,[milkIce,snow,blue])
}

function jokulsarlon(b) {
  sea(b, 96, 76, water(0x26546c), water(0x62929f), 449, 92)
  // A low glacial tongue is visible beyond the lagoon. Dark bands of ash
  // divide the two older blue bergs nearest the black sand of the outlet.
  wall(b,[[-76,33,13,44],[-52,31,16,52],[-31,39,14,54],[-21,38,19,60],[11,42,23,61],[42,35,17,57],[68,27,19,41]],
    [[0.85,1,snow],[0.74,1.2,milkIce],[0.4,3,blue],[0.29,5,slate],[0,6,coldIce]],snow,2.4)
  for (const [x,z,w,d,h,drift] of [[-57,14,17,11,14,-4],[-33,9,13,8,10,4],[-9,24,12,9,14,-4],[38,14,19,10,16,5],
    [69,8,10,13,20,-2],[2,-19,10,7,6,2],[43,-24,8,6,4,-1],[23,-40,12,8,7,-4],[-55,-29,6,7,4,1]]) berg(b,x,z,w,d,h,drift,x+92)
  for (const [x,z,w,d,h] of [[-25,-18,17,12,22],[22,4,14,10,17]]) {
    mound(b,x,z,w,d,[[0.89,h*0.14,coldIce],[1.04,h*0.24,blue,0,0,0.5],[0.87,h*0.47,milkIce,1,1,1.8],
      [0.82,h*0.51,basalt,1,1,1.8],[0.73,h*0.68,blue,1.4,2,2.6],[0.48,h*0.91,milkIce,2,2,1.2],[0.29,h,snow,3,2,1.5]],
    {n:24,peak:2.2,rough:0.18,p:0.76})
  }
  mound(b,-43,-52,32,11,[[0.87,2,basalt],[0.49,3.8,rock(0x292831)]],{peak:0.6,rough:0.14})
  rockfall(b,52,38,-36,-46,48,11,5.3,[milkIce,blue,snow])
  const r=rng(411)
  for (let i=0;i<32;i++) berg(b,(r()-0.5)*141,(r()-0.5)*86,1.1+3*r(),1.2+2*r(),1.3+2*r(),0.3,i+767,8)
}

function aletsch(b) {
  const grey = rock(0x938577), moraine = rock(0x635c52), grit = rock(0xc3b49f)
  // View down the Great Aletsch. A meandering cross-section joins the
  // bordering scree, with two narrow medial moraines carried down the ice.
  const bands = [[-1,0],[-0.93,45,grey],[-0.84,57,snow],[-0.75,47,slate],[-0.65,33,grey],[-0.55,21,grit],[-0.47,11,moraine],
    [-0.42,8,aquaIce],[-0.34,9,blue],[-0.26,10,milkIce],[-0.21,11,snow],[-0.17,11,moraine],[-0.12,12,milkIce],
    [0,12.5,snow],[0.11,11.8,milkIce],[0.14,11.7,moraine],[0.22,10.8,snow],[0.32,9,milkIce],[0.38,8,blue],[0.42,7,aquaIce],
    [0.48,12,moraine],[0.57,19,grit],[0.67,28,grey],[0.74,39,slate],[0.82,46,snow],[0.93,41,grey],[1,0,slate]]
  const station = (v,u,h) => {
    const f = Math.max(0,1-u*u), k = abs(u) < 0.46 ? 0.94 : 6.4
    const seam = sin(v*23+u*8)+0.41*sin(v*92+u*12)+0.66*cos(v*9-u*7)+.21*cos(v*139-u*3)
    const breakUp=sin(v*33+u*17)+.45*sin(85*v+u*3)
    return [84*u+(20*sin(5.4*v-0.7)+5*sin(9*v)+1.5*breakUp)*f, h ? Math.max(1,h+(1-v)*17+k*seam+2.6*abs(u)*cos(8*v)) : 0,
      77-154*v + 5.6*sin(PI*v)*cos(6*u)]
  }
  let prev
  for (const [u,h,s] of bands) {
    const row=list(71,j=>station(j/70,u,h))
    // The row direction is -Z; connect from the right bank to the left.
    if (prev) {
      strip(b,s,row,prev,true)
      for (const i of [0,70]) {
        const [p,q] = i ? [prev[i],row[i]] : [row[i],prev[i]]
        closeEdge(b,s,p,q)
      }
    }
    prev=row
  }
  const r=rng(748)
  for (let j=0; j<48; j++) {
    const u = (j%2 ? 1 : -1)*(0.26+r()*0.13), v=0.07+r()*0.85, [x,y,z]=station(v,u,10)
    mound(b,x,z,2.6+r()*3,0.75+r()*1.6,[[0.82,y-0.6,blue],[0.6,y+0.9,milkIce,1,0,0.44]],{foot:y-5,peak:0.53,n:8,p:0.7})
  }
}

function ilulissat(b) {
  sea(b, 94, 77, water(0x244a66), water(0x51758b), 997, 74)
  // Large tabular fragments grounded near the mouth of the icefjord,
  // surrounded by much finer brash ice. The high prow is deeply channelled.
  for (const [x,z,rx,rz,h,dx] of [[-57,28,24,18,26,-4],[-17,37,27,19,34,5],[34,35,23,18,19,3],[64,27,18,14,23,-2],
    [55,-14,23,15,22,3],[-51,-21,17,15,16,-3],[-25,-35,14,12,13,-4],[18,-38,17,14,11,5]]) {
    mound(b,x,z,rx,rz,[[0.96,h*0.19,coldIce],[0.97,h*0.38,blue,0,0,1.6],[0.82,h*0.84,milkIce,dx,0,1.9],
      [0.76,h,snow,dx,0,1.1],[0.41,h+1,snow,dx,0,1.1]],{ n:19, p:0.52, rough:0.15, peak:1.04 })
  }
  mound(b,0,-1,32,22,[[0.91,7,blue],[0.94,16,milkIce,0,1,2],[0.69,29,blue,3,1,4.2],[0.53,43,milkIce,6,2,4.6],[0.24,49,snow,8,2,3.4]],{peak:3,p:0.68,rough:0.18,n:33})
  for (let i=0; i<9; i++) {
    const x=(i-4)*5.5
    berg(b,x,-18+0.018*x*x,4,5,39-abs(x)+4*sin(i*1.8),6,i+521)
  }
  const r=rng(99)
  for (let i=0; i<72; i++) {
    const a=TAU*i/72, f=0.43+0.48*r()
    berg(b,84*f*cos(a),70*f*sin(a),1.3+r()*4,1.3+r()*3.2,1.3+4.4*r(),1.1,i+333,7)
  }
  mound(b,50,-51,23,13,[[0.84,5,slate],[0.69,8,rock(0x796757),1,0,1.7],[0.56,9,snow,1,0,1.7]],{peak:1.5,rough:0.16})
}

// Approximate masses of the modelled sections only, in kg. Land boxes below
// are [x, z, width, depth, height], all starting on the common grade plane.
export const waters = {
  'niagara-falls': site('Niagara Falls', ['waterfall','horseshoe falls','canadian falls','niagara river','ontario','new york'],
    ['canada','usa','united states'], [43.078,-79.075], 345, [192,128], 412000000,
    [[0,27,64,32,27],[-43,22,22,38,27],[43,22,22,38,27],[-60,13,13,47,27],[60,13,13,47,27],[-74,1,17,51,28],[74,1,17,51,28]], niagara),
  'jog-falls': site('Jog Falls', ['waterfall','karnataka','gerusoppa','sharavathi river','western ghats','raja','rani'],
    ['india'], [14.229,74.812], 275, [164,100], 1460000000,
    [[-60,9,20,47,94],[-40,18,20,37,96],[-22,16,16,44,91],[-8,21,14,37,88],[13,17,26,43,91],[31,16,10,42,90],[46,18,20,39,92],[64,9,16,49,84],[2,-16,26,12,4]], jog),
  'iguazu-falls': site('Iguazú Falls', ['waterfall','iguazu','iguassu','iguacu','iguaçu','parana','misiones','cataratas','rainforest'],
    ['argentina','brazil'], [-25.686,-54.445], 28, [192,130], 463000000,
    [[-75,10,17,34,29],[-57,17,21,33,30],[-42,20,13,33,32],[-56,-8,34,14,12],[-20,30,30,27,37],[-20,4,30,22,15],[-3,20,13,35,34],[21,33,34,26,36],[44,23,13,36,32],[62,16,23,26,32],[79,7,12,21,30],[-1,-13,15,16,7],[28,-27,20,22,6]], iguazu),
  'angel-falls': site('Angel Falls', ['waterfall','salto angel','salto ángel','kerepakupai meru','auyan tepui','canaima','guiana highlands'],
    ['venezuela'], [5.968,-62.535], 26, [166,108], 1750000000,
    [[-53,12,26,45,113],[-29,17,22,44,116],[-1,24,34,37,116],[25,19,18,43,115],[48,12,26,47,113],[-43,-13,46,29,25],[42,-12,45,30,24],[-1,-8,31,37,21]], angel),
  'victoria-falls': site('Victoria Falls', ['waterfall','zambezi','mosi oa tunya','smoke that thunders','livingstone','cataract'],
    ['zambia','zimbabwe'], [-17.924,25.857], 180, [196,102], 568000000,
    [[-79,10,17,23,38],[-53,16,35,29,39],[-31,18,11,34,40],[0,22,51,33,39],[30,20,10,32,40],[50,19,30,30,39],[76,12,21,24,39],[-58,-27,38,16,12],[58,-27,38,16,12]], victoria),
  'yosemite-falls': site('Yosemite Falls', ['waterfall','yosemite valley','upper falls','lower falls','granite','california','sierra nevada'],
    ['usa','united states'], [37.756,-119.596], 175, [170,114], 1530000000,
    [[-58,13,28,44,89],[-37,18,15,38,104],[-15,24,28,37,111],[10,23,23,36,101],[34,19,23,36,90],[56,20,21,33,93],[-30,-6,39,24,40],[0,-9,21,21,29],[16,-12,14,23,25],[33,-8,20,23,36],[54,-7,22,21,48]], yosemite),
  'skogafoss': site('Skógafoss', ['waterfall','skogafoss','skoga river','south coast','skógar','black sand'],
    ['iceland'], [63.532,-19.511], 184, [162,120], 987000000,
    [[-59,8,24,41,43],[-32,15,30,48,55],[0,21,31,42,60],[31,14,31,47,56],[59,7,24,44,47],[-43,-24,36,25,11],[43,-24,36,25,11]], skogafoss),
  'kuang-si-falls': site('Kuang Si Falls', ['waterfall','tat kuang si','luang prabang','turquoise pools','travertine','cascade'],
    ['laos'], [19.749,101.992], 15, [144,116], 206000000,
    [[5,35,56,11,42],[-26,24,18,22,39],[34,23,19,23,42],[-1,24,37,10,26],[-39,8,23,21,21],[41,7,23,23,17],[-1,13,54,13,17],[-1,0,76,15,9],[-43,-15,21,24,11],[47,-16,21,23,8],[4,-17,69,18,4]], kuangSi),
  'ban-gioc-falls': site('Ban Gioc–Detian Falls', ['waterfall','bản giốc','detian','cao bang','guangxi','quay son river','cascade'],
    ['vietnam','china'], [22.854,106.723], 168, [192,122], 535000000,
    [[-66,15,27,27,26],[-54,29,26,23,43],[-39,6,21,38,29],[-27,34,20,22,37],[2,26,41,24,32],[34,33,25,25,49],[60,20,25,26,41],[15,7,81,15,19],[58,4,15,19,19],[-6,-7,49,16,9],[39,-9,43,18,9],[66,-10,13,17,19],[-34,-26,15,19,6]], banGioc),
  'rhine-falls': site('Rhine Falls', ['waterfall','rheinfall','neuhausen','schaffhausen','rhine river','rapids'],
    ['switzerland'], [47.678,8.615], 255, [188,120], 278000000,
    [[-68,7,22,38,15],[-43,15,30,42,15],[0,22,55,39,15],[43,15,31,44,15],[68,6,21,40,15],[-14,-1,12,18,25],[10,1,9,13,19],[-78,0,12,23,18],[76,1,12,23,20],[-7,-9,82,16,5]], rhine),

  'great-barrier-reef': site('Great Barrier Reef', ['reef','heart reef','hardy reef','whitsundays','queensland','coral','lagoon'],
    ['australia'], [-19.775,149.249], 180, [192,148], 33200000,
    [[-12,0,41,29,3.8],[-12,-20,21,13,3.5],[-27,15,20,11,4],[4,15,19,12,4],[53,30,23,20,3.1],[58,7,20,20,3],[50,-13,16,15,2.7],[37,-30,10,10,2.7],[-64,25,11,14,2.8],[-52,42,17,11,3]], barrier),
  'great-blue-hole': site('Great Blue Hole', ['reef','belize barrier reef','coral','lighthouse reef','marine sinkhole','atoll','caribbean'],
    ['belize'], [17.316,-87.535], 180, [176,156], 34600000,
    [[0,50,33,12,2.6],[0,-50,33,12,2.6],[54,0,13,34,2.9],[-54,0,13,34,2.9],
      ...[-1,1].flatMap(a => [-1,1].flatMap(d => [[a*26,d*43,18,11,2.6],[a*41,d*33,12,12,2.7],[a*49,d*21,11,12,2.8]]))], blueHole),
  'maldives': site('Maldives', ['island','atoll','beach','indian ocean','baa atoll','white sand','palm trees','lagoon'],
    ['maldives'], [5.158,73.125], 190, [192,138], 18400000,
    [[-16,4,52,40,3.8],[-48,11,15,28,2.4],[19,3,18,37,2.6],[39,9,22,19,2.1],[59,15,15,10,1.8]], maldives),
  'ha-long-bay': site('Ha Long Bay', ['bay','ha long','halong','hạ long','quang ninh','gulf of tonkin','karst','islands','limestone'],
    ['vietnam'], [20.91,107.18], 145, [196,150], 547000000,
    [[-62,18,32,34,35],[-42,24,32,31,56],[-25,28,19,20,33],[10,47,39,22,30],[39,38,32,26,44],[61,-4,32,38,52],[43,-9,19,23,24],[-43,-28,28,25,22],[-25,-29,12,11,2.1]], haLong),
  'anse-source-dargent': site('Anse Source d’Argent', ['beach','la digue','seychelles','anse source d argent','pink granite','palms','indian ocean'],
    ['seychelles'], [-4.371,55.827], 248, [178,122], 184000000,
    [[-54,-6,35,35,21],[-34,-4,29,25,28],[-26,-18,21,17,12],[-12,-11,16,13,8],[50,0,28,24,16],[66,-10,17,18,10],[32,1,12,11,6],[-25,2,38,29,3],[15,13,42,23,3],[57,8,29,18,3]], seychelles),
  'whitehaven-beach': site('Whitehaven Beach', ['beach','hill inlet','whitsunday island','queensland','silica sand','sandbars','coast'],
    ['australia'], [-20.25,149.026], 100, [196,146], 90700000,
    [[-60,36,31,21,14],[-28,46,37,21,18],[5,50,34,20,14],[36,40,26,21,9],[67,34,24,18,12],[-54,7,22,10,2.2],[-29,6,23,10,2.2],[-4,14,25,9,2.2],[15,14,14,9,2.1],[-6,-4,28,9,2],[18,-9,16,9,2],[41,-16,27,9,2],[-25,-40,24,8,1.6],[6,-33,22,7,1.6],[36,-22,27,7,1.6]], whitehaven),
  'navagio-beach': site('Navagio Beach', ['beach','shipwreck beach','zakynthos','zante','ionian sea','limestone cliffs','cove'],
    ['greece'], [37.86,20.625], 293, [190,136], 1050000000,
    [[-73,1,21,60,54],[-54,16,18,48,62],[-34,33,21,30,62],[-2,39,43,24,59],[29,34,22,26,63],[49,23,18,39,61],[68,4,20,53,50],[-33,8,24,30,3],[0,14,43,24,3],[33,8,24,30,3],[-1,10,27,8,5.6]], navagio),
  'maya-bay': site('Maya Bay', ['beach','ko phi phi leh','koh phi phi','krabi','andaman sea','bay','karst','limestone'],
    ['thailand'], [7.679,98.766], 250, [196,150], 508000000,
    [[-67,-11,26,45,54],[-53,26,35,33,44],[-25,45,40,23,23],[49,25,39,34,59],[70,-5,24,43,37],[-32,16,25,21,3],[1,27,42,29,4],[35,14,25,23,3]], mayaBay),
  'cliffs-of-moher': site('Cliffs of Moher', ['coast','sea cliffs','county clare','wild atlantic way','ireland','atlantic ocean','shale'],
    ['ireland'], [52.972,-9.43], 265, [196,120], 839000000,
    [[-75,2,18,46,51],[-57,6,18,55,52],[-40,18,16,43,48],[-20,15,24,54,44],[-1,19,14,45,40],[14,27,16,35,34],[37,24,29,36,31],[63,25,23,21,25],[77,25,8,11,20]], moher),
  'boulders-beach': site('Boulders Beach', ['beach','cape town','simons town','african penguins','foxy beach','granite','false bay'],
    ['south africa'], [-34.197,18.452], 80, [150,108], 83700000,
    [[-42,4,24,18,13],[-24,9,19,21,10],[21,18,33,17,10],[37,11,23,15,16],[53,3,20,14,9],[37,-8,12,16,8],[45,-21,20,14,7],[-46,-11,16,14,8],[-38,-19,12,10,5],[-5,17,14,11,7],[-20,1,37,27,4],[11,11,24,23,4],[46,5,20,26,3]], boulders),
  'na-pali-coast': site('Nā Pali Coast', ['coast','na pali','napali','kauai','hawaii','kalalau beach','pacific ocean','sea cliffs'],
    ['usa','united states'], [22.175,-159.655], 322, [196,130], 941000000,
    [[-73,1,18,43,43],[-55,5,18,50,53],[-39,4,14,52,57],[-26,6,13,52,66],[-13,11,14,42,50],[4,31,22,23,36],[22,19,16,40,46],[36,13,14,39,59],[52,10,19,45,63],[72,6,19,38,45],[2,0,25,27,3]], napali),

  'lake-bled': site('Lake Bled', ['lake','bled island','julian alps','church of the assumption','slovenia','alpine lake'],
    ['slovenia'], [46.363,14.09], 155, [192,142], 77200000,
    [[-6,2,52,41,9],[-36,1,15,32,4],[24,1,16,32,4],[-5,-24,9,13,3],[-5,2,11,18,20],[-13,1,5,5,36],[-5,-6,3.5,3.5,27],[7,4,7,11,16],[-56,38,40,16,9],[41,46,40,16,9]], bled),
  'moraine-lake': site('Moraine Lake', ['lake','banff','alberta','valley of the ten peaks','canadian rockies','rockpile','turquoise lake'],
    ['canada'], [51.322,-116.186], 41, [196,146], 847000000,
    [[-70,27,24,20,46],[-44,33,26,26,50],[-18,40,24,25,50],[6,44,22,27,43],[30,40,25,27,46],[52,33,17,27,49],[71,22,21,22,42],[-57,18,33,19,24],[56,10,26,28,24],[72,-10,19,38,18],[-54,-21,39,46,10]], moraine),
  'plitvice-lakes': site('Plitvice Lakes', ['lake','waterfall','plitvice lakes national park','plitvička jezera','travertine','cascade','forest','boardwalk'],
    ['croatia'], [44.89,15.61], 40, [176,138], 182000000,
    [[-62,7,24,65,17],[62,7,24,65,17],[-38,32,25,23,14],[-6,29,36,27,14],[29,34,33,23,14],[-41,3,23,28,7],[-15,-4,29,39,7],[16,-1,31,30,7],[42,1,20,35,7]], plitvice),
  'dead-sea': site('Dead Sea', ['lake','salt lake','salt crystals','jordan valley','lowest point','hypersaline','brine'],
    ['jordan','israel','palestine'], [31.415,35.568], 264, [188,130], 287000000,
    [[-64,28,29,21,20],[-31,33,35,27,17],[3,37,30,24,16],[33,33,28,21,16],[63,27,28,21,21],[-33,12,72,16,2.8],[36,12,65,16,2.8],[-48,-11,31,15,2.5],[-20,-21,26,19,2.5],[6,-8,19,13,2.5],[41,-15,31,25,2.6],[12,-34,17,10,2.5],[-53,-35,11,9,2.4]], deadSea),
  'lake-baikal': site('Lake Baikal', ['lake','siberia','frozen lake','blue ice','pressure ridge','olkhon','winter'],
    ['russia'], [53.16,107.25], 95, [188,140], 63500000,
    [[-50,33,39,19,11],[-62,-11,16,15,7],[-43,-14,21,14,9],[-22,-12,20,16,10],[-5,-2,15,16,12],[12,9,18,14,10],[32,15,22,14,9],[54,14,20,14,8],[68,13,10,12,6]], baikal),
  'lake-titicaca': site('Lake Titicaca', ['lake','uros','puno','floating islands','totora reeds','andes','altiplano'],
    ['peru','bolivia'], [-15.821,-69.971], 215, [186,138], 8300000,
    [[-35,9,56,36,2.3],[32,23,38,26,2.3],[35,-22,44,23,2.3],[-56,7,7,7,9],[-42,14,7,7,9],[-28,7,7,7,9],[-14,14,7,7,9],[18,22,7,7,9],[32,27,7,7,9],[46,22,7,7,9],[19,-23,7,7,9],[51,-19,7,7,9]], titicaca),
  'lake-hillier': site('Lake Hillier', ['lake','pink lake','middle island','western australia','recherche archipelago','salt lake','southern ocean'],
    ['australia'], [-34.095,123.202], 180, [196,144], 52000000,
    [[-69,10,15,26,4.2],[-58,32,15,14,4.1],[-29,40,35,10,4.2],[-3,45,17,10,4.2],[21,53,32,10,4.2],[48,45,22,11,4.1],[65,31,13,19,4.1],[70,5,13,31,4.2],[56,-15,17,13,4.1],[27,-26,35,10,4.1],[-5,-31,28,10,4.1],[-33,-35,23,9,4.1],[-58,-17,20,14,4.1]], hillier),
  'pangong-tso': site('Pangong Tso', ['lake','pangong lake','ladakh','tibet','himalayas','brackish lake','changthang'],
    ['india','china'], [33.912,78.459], 292, [196,136], 595000000,
    [[-69,21,26,24,32],[-47,28,19,32,33],[-26,31,21,35,35],[-1,38,25,32,26],[28,35,28,32,31],[51,30,19,32,36],[71,23,21,28,35],[-54,-36,38,22,3],[-21,-30,29,20,3],[6,-22,24,13,3],[25,-20,16,8,2]], pangong),

  'milford-sound': site('Milford Sound', ['fjord','fiord','piopiotahi','fiordland','south island','waterfall','mitre peak'],
    ['new zealand'], [-44.641,167.898], 132, [196,164], 961000000,
    [[-71,-20,25,52,33],[-60,5,37,55,68],[-44,19,27,31,39],[-39,36,33,26,35],[48,34,36,32,53],[63,-4,34,54,56],[69,-39,26,31,25],[-34,54,35,20,40],[-2,60,27,13,29],[22,56,27,18,34],[36,27,16,20,35],[-34,-56,46,17,2.3]], milford),
  'geirangerfjord': site('Geirangerfjord', ['fjord','geiranger','seven sisters','waterfall','western norway','sunnmore','fiord'],
    ['norway'], [62.107,7.094], 205, [196,136], 1160000000,
    [[-71,10,23,30,50],[-49,21,21,31,54],[-24,30,27,35,69],[6,31,33,38,71],[35,24,22,37,65],[55,17,18,41,60],[72,5,14,49,46],[-52,-38,37,19,6]], geiranger),
  'perito-moreno-glacier': site('Perito Moreno Glacier', ['glacier','patagonia','los glaciares','argentine lake','lago argentino','santa cruz','ice wall','calving'],
    ['argentina'], [-50.496,-73.048], 84, [196,130], 261000000,
    [[-74,17,19,23,32],[-55,16,19,37,33],[-35,20,21,38,35],[-13,16,21,52,33],[10,18,24,47,35],[34,17,23,45,35],[56,20,21,32,35],[75,20,16,20,33],[-53,-26,13,10,7],[42,-31,16,9,6],[57,-11,10,7,9],[-6,-38,8,7,4]], moreno),
  'jokulsarlon': site('Jökulsárlón', ['lake','jokulsarlon','glacier lagoon','icebergs','diamond beach','vatnajokull','black sand'],
    ['iceland'], [64.048,-16.179], 179, [196,156], 122000000,
    [[-54,40,38,17,13],[-19,46,33,19,15],[15,50,33,18,18],[50,41,30,16,15],[-57,14,24,16,11],[-33,9,19,12,8],[-9,24,17,13,11],[38,14,28,15,14],[69,8,15,18,16],[2,-19,14,10,5],[43,-24,12,9,3],[23,-40,17,12,6],[-25,-18,25,18,19],[22,4,21,14,14],[-43,-52,48,16,3]], jokulsarlon),
  'aletsch-glacier': site('Aletsch Glacier', ['glacier','great aletsch','valais','bernese alps','swiss alps','medial moraines','jungfrau'],
    ['switzerland'], [46.442,8.079], 194, [174,158], 1380000000,
    [[0,0,164,153,8],[-72,0,15,149,42],[71,0,15,149,38],[-59,33,14,84,38],[-60,-45,15,59,28],[59,34,14,80,40],[60,-42,14,65,34],[1,54,99,44,20],[0,11,85,41,16],[2,-32,81,41,12]], aletsch),
  'ilulissat-icefjord': site('Ilulissat Icefjord', ['fjord','glacier','greenland','sermeq kujalleq','disko bay','icebergs','arctic'],
    ['greenland','denmark'], [69.188,-51.114], 260, [192,158], 153000000,
    [[-57,28,35,26,22],[-17,37,41,28,30],[34,35,34,27,16],[64,27,26,20,19],[55,-14,35,21,19],[-51,-21,25,22,14],[-25,-35,20,17,11],[18,-38,24,19,9],[0,-1,45,35,39],[50,-51,33,19,8]], ilulissat),
}
