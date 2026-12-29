// Small scenic sections, in metres. The anchors are approximate public viewpoints / formations.
import { THREE, TAU, rng } from './build.mjs'

const { sin, cos, abs, exp, max, min, PI } = Math
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n))
const mix = (a, b, t) => a + (b - a) * t
const bell = x => exp(-x * x)
const power = (x, p) => Math.sign(x) * abs(x) ** p
const red = c => ['red-strata', c], grey = c => ['alpine-rock', c], leaf = c => ['green-cliff', c]
const sand = c => ['sandstone', c], sea = c => ['coral-shallows', c]
const rust = red(0xdf8052), ochre = red(0xf8b77c), iron = red(0xb8593d), clay = red(0xed9566)
const buff = grey(0xe4c194), chalk = grey(0xfff5dc), flint = grey(0x887d71), shale = grey(0x615c5a)
const turf = leaf(0x98ad58), bush = leaf(0x677d41), pine = leaf(0x385d3c)

// u follows a row, v travels up the section. A closed row runs from +z towards +x.
// Keep consecutive courses of the same rock together to smooth their shared edge.
function courses(b, rows, surfaces, closed = true, flat = false) {
  const n = rows[0].length, steps = closed ? n : n - 1
  for (let j = 0; j < rows.length - 1;) {
    let k = j + 1
    while (k < rows.length - 1 && surfaces[k] === surfaces[j]) k++
    b.skin(surfaces[j], steps, k - j, (u, v) => rows[j + Math.round(v * (k - j))][Math.round(u * steps) % n], { flat })
    j = k
  }
}

function triangles(b, surface, points) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3))
  b.add(g, surface)
}

function fan(b, surface, ring, center, top = true) {
  const p = []
  ring.forEach((v, i) => {
    const w = ring[(i + 1) % ring.length]
    p.push(center, top ? v : w, top ? w : v)
  })
  triangles(b, surface, p)
}

// Cross sections run clockwise in x,y from the left foot over the crest to the right foot.
// Close both ends even for re-entrant lips and slots. z increases into the scene.
function cut(b, n, surfaces, section, flat = false, apron = 0) {
  const slices = list(n + 1, i => section(i / n))
  // Carry the exposed beds around a weathered end spur, down towards grade.
  if (apron) {
    for (const s of [-1, 1]) {
      const end = s < 0 ? slices[0] : slices.at(-1), center = (end[0][0] + end.at(-1)[0]) / 2
      for (let j = 1; j <= 7; j++) {
        const u = j / 7, a = u * 1.49
        const row = end.map(([x, y, z]) => {
          const dx = x - center, spur = 1 + sin(0.7 * dx + s) * 0.092 + cos(0.36 * y - s) * 0.058
          return [center + dx * (0.25 + 0.75 * cos(a)), y * (1 - 0.985 * u ** 1.75), z + s * apron * sin(a) * (1 + (spur - 1) * (1 - u))]
        })
        if (s < 0) slices.unshift(row); else slices.push(row)
      }
    }
  }
  courses(b, slices[0].map((_, i) => slices.map(row => row[i])), surfaces, false, flat)
  for (const end of [0, slices.length - 1]) {
    const row = slices[end], p = [], outline = row.map(([x, y]) => new THREE.Vector2(x, y))
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outline, [])) {
      const a = row[i], c = row[j], d = row[k]
      const front = (c[0] - a[0]) * (d[1] - a[1]) < (c[1] - a[1]) * (d[0] - a[0])
      p.push(a, ...(front === (end === 0) ? [c, d] : [d, c]))
    }
    triangles(b, surfaces[0], p)
  }
}

// A weathered outcrop. Each bed describes [height, x radius, material above, z radius,
// x offset, z offset] in fractions of the enclosing dimensions. The flutes follow bedding.
function outcrop(b, x, z, rx, rz, h, beds, palette, {
  y = 0, n = 20, seed = x * 7 + z * 3 + h, angle = 0, rough = 0.12, warp = 0.05,
  square = 2.7, lean = 0, flat = false, flute = 0,
} = {}) {
  const a = angle * PI / 180, phase = seed * 0.73, random = rng(seed * 9831)
  const rays = list(n, (_, t) => {
    const u = TAU * t, s = sin(u), c = cos(u), r = (abs(s) ** square + abs(c) ** square) ** (-1 / square)
    const chip = 0.46 * sin(3 * u + phase) + 0.29 * cos(5 * u - seed) + 0.8 * (random() - 0.5)
    return [s * r, c * r, chip, u]
  })
  const center = ([t, , , , dx = 0, dz = 0]) => {
    const X = rx * (dx + t * lean), Z = rz * dz
    return [x + X * cos(a) - Z * sin(a), y + h * t, z + Z * cos(a) + X * sin(a)]
  }
  const rows = beds.map(bed => {
    const [t, r, , d = r] = bed, [cx, cy, cz] = center(bed)
    return rays.map(([s, c, chip, u]) => {
      const w = 1 + rough * (chip + 0.29 * sin(6 * u + 8 * t + phase) + 0.2 * (random() - 0.5))
        - flute * max(0, cos(u * 9 + phase + t)) ** 4
      const X = rx * r * s * w, Z = rz * d * c * w
      const dy = warp * h * min(1, t * 5) * (0.54 * sin(2 * u + phase) + 0.41 * chip + 0.28 * sin(u + 3 * t))
      return [cx + X * cos(a) - Z * sin(a), cy + dy, cz + X * sin(a) + Z * cos(a)]
    })
  })
  const surfaces = beds.map(([, , i = 0]) => palette[i])
  courses(b, rows, surfaces, true, flat)
  if (y > 0) fan(b, surfaces[0], rows[0], center(beds[0]), false)
  fan(b, surfaces.at(-1), rows.at(-1), center(beds.at(-1)))
}

const roundBeds = [[0, 0.49], [0.12, 0.8], [0.39, 1], [0.68, 0.94], [0.9, 0.74], [1, 0.41]]
function block(b, surface, x, y, z, rx, rz, h, angle = 0, opts = {}) {
  outcrop(b, x, z, rx, rz, h, roundBeds, [surface], { n: 15, lean: 0.09, warp: 0.08, angle, y, ...opts })
}

// Low, feathered ground at grade. No walking barrier around the scenic section.
function ground(b, surface, rx, rz, h = 0.13, opts = {}) {
  outcrop(b, 0, 0, rx, rz, h, [[0, 1], [0.72, 0.87], [1, 0.56]], [surface],
    { n: 68, rough: 0.036, warp: 0.15, square: 3, ...opts })
}

function scree(b, seed, palette, x, z, rx, rz, r, count) {
  const rand = rng(seed)
  for (let i = 0; i < count; i++) {
    const a = TAU * rand(), k = Math.sqrt(rand()), w = r * (0.25 + 0.75 * rand() ** 2)
    outcrop(b, x + rx * k * sin(a), z + rz * k * cos(a), w, w * (0.5 + rand() * 0.4), w * (0.46 + rand()),
      [[0, 0.85], [0.47, 1], [1, 0.52]], [palette[i % palette.length]], { n: 7, angle: rand() * 180, rough: 0.23, warp: 0.13, flat: true })
  }
}

function clump(b, s, x, y, z, r, h = r * 0.83) {
  const g = new THREE.DodecahedronGeometry(1).rotateY(x - z).scale(r, h, r * 0.87)
  g.computeBoundingBox()
  b.add(g.translate(x, max(y, -g.boundingBox.min.y), z), s)
}

function fir(b, x, y, z, h) {
  b.post(['wood', 0x705038], x, y, z, h * 0.045, h * 0.019, h * 0.68, 6)
  for (let i = 0; i < 3; i++) {
    b.post(i === 2 ? bush : pine, x, y + h * (0.19 + i * 0.2), z, h * (0.25 - i * 0.044), h * 0.01, h * 0.44, 8, i)
  }
}

// Water rises only a few centimetres. The pale, broken wash around each stack meets the water.
function tide(b, rx, rz, color = 0x37868c) {
  const rows = list(12, (i, t) => list(80, (_, u) => {
    const a = TAU * u, r = (1 - t) * (1 + 0.014 * sin(9 * a) + 0.019 * cos(6 * a))
    const x = rx * sin(a) * r, z = rz * cos(a) * r
    return [x, i ? 0.17 + 0.023 * sin(z * 2 + x * 0.3) + 0.014 * cos(x + z) : 0, z]
  }))
  const s = sea(color)
  courses(b, rows, rows.map(() => s)); fan(b, s, rows.at(-1), [0, 0.17, 0])
}

function wash(b, x, z, rx, rz) {
  const rows = [1.32, 1.18, 1.02, 0.8, 0.45].map((r, i) => list(42, (_, t) => {
    const a = TAU * t, w = r * (1 + 0.08 * sin(a * 7 + x) + 0.06 * cos(a * 11 + z))
    return [x + rx * sin(a) * w, i ? [0, 0.21, 0.36, 0.33, 0.1][i] + 0.05 * sin(8 * a + x) : 0, z + rz * cos(a) * w]
  }))
  courses(b, rows, [sea(0x6ab4bd), sea(0xb9e8e1), sea(0xf2fff9), sea(0x85cbce)])
}

// Sweep a rounded section from the left abutment over the opening down to the right.
// Each frame specifies outer and inner points in elevation, then depth centre and radius.
function portal(b, frames, palette, { square = 0.69, rough = 0.06, n = 32, steps = 4, flat = false } = {}) {
  const rows = [], surfaces = []
  for (let k = 0; k <= (frames.length - 1) * steps; k++) {
    const i = min(Math.floor(k / steps), frames.length - 2), t = k / steps - i
    const [X, Y, x, y, z, d] = frames[i].slice(0, 6).map((p, j) => mix(p, frames[i + 1][j], t))
    surfaces.push(palette[frames[i][6] ?? 0])
    rows.push(list(n, (_, u) => {
      const a = u * TAU, r = 1 + rough * (0.63 * cos(5 * a + k * 0.29) + 0.34 * sin(8 * a - k * 0.37) + 0.47 * cos(k * 1.8))
      const w = 0.5 + 0.5 * power(cos(a), square) * r
      return [mix(x, X, w), mix(y, Y, w), z + d * power(sin(a), square) * r]
    }))
  }
  courses(b, rows, surfaces, true, flat)
}

// ---- The Colorado Plateau ----

function grandCanyon(b) {
  // Kaibab rim, pale Coconino, rust-red cliffs, stair-stepped slopes and dark inner gorge.
  const stripe = [shale, grey(0x946458), iron, rust, ochre, clay, red(0xb55240), rust, clay, red(0xf8c291), buff, leaf(0xb7af76)]
  const section = [[0, 0], [1, 5], [5, 9], [6, 14], [16, 20], [17, 22], [24, 24], [25, 32],
    [35, 38], [39, 44], [40, 50], [43, 53], [58, 53], [66, 0]]
  const river = x => -24 + 6 * sin(0.075 * x) + 3 * cos(0.123 * x + 1)
  // Rotate a long cut so its strata face front.
  b.at(0, 0, 0, 90, () => {
    cut(b, 94, [...stripe, buff], t => {
      const x = 89 - t * 178, lip = 0.79 + 0.22 * (0.5 + 0.5 * cos(0.113 * x)) + 0.07 * sin(0.38 * x)
      return section.map(([run, y], i) => {
        const k = min(1, y / 22), spur = 8 * sin(0.094 * x + k) + 3 * cos(0.36 * x + k) + 1.6 * sin(1.42 * x)
        const z = i < 12 ? river(x) + 4 + run + spur * k + 0.42 * sin(i + x) : 54 + (i - 12) * 5 + 2 * cos(x)
        return [z, y * lip, -x]
      })
    }, true, 6)
    cut(b, 90, [sand(0xdfb28d), sea(0x73a593), sea(0x498981), sea(0x589081), sand(0xedbc83)], t => {
      const x = 89 - t * 178, r = river(x)
      return [[-10, 0], [-4.3, 0.22], [-2.7, 0.24], [2, 0.2], [4.6, 0.22], [7, 0]].map(([d, y]) => [r + d, y, -x])
    })
  })
  const temple = [[0, 1, 1], [0.18, 0.77, 2], [0.22, 0.74, 3], [0.41, 0.49, 4], [0.44, 0.49, 5],
    [0.48, 0.39, 6], [0.67, 0.36, 7], [0.79, 0.23, 8], [0.94, 0.21, 9], [1, 0.14, 10]]
  for (const [x, z, w, d, h] of [[-60, 16, 25, 24, 49], [-19, 19, 28, 29, 55], [11, 12, 19, 21, 37], [42, 16, 29, 28, 47],
    [66, 0, 17, 14, 32], [-63, -48, 27, 13, 23], [-31, -51, 22, 11, 14], [61, -47, 28, 13, 24]]) {
    outcrop(b, x, z, w, d, h, temple, stripe, { n: 32, square: 4, warp: 0.026, flute: 0.17, rough: 0.14, flat: true })
  }
  ground(b, sand(0xd69b75), 89, 62, 0.1, { square: 5 })
  scree(b, 93, [rust, shale, iron], 0, -43, 44, 5, 2.4, 33)
}

function horseshoe(b) {
  // One continuous river meander. The two legs diverge a little at the back.
  const loop = (r, y, erode = 0) => list(107, i => {
    const a = 0.44 + (TAU - 0.88) * i / 106
    const w = r + erode * (2 * sin(7 * a) + 1.2 * cos(19 * a) + 0.72 * sin(a * 31 + y * 0.1))
    // Lower the near rim of the relief to reveal the river from the front.
    const rim = r > 55 ? 1 - 0.85 * max(0, -cos(a)) ** 2 : 1
    return [sin(a) * w, y * (1 + 0.044 * sin(3 * a) - 0.024 * cos(7 * a)) * rim, w * cos(a) * 0.82 - 1]
  })
  const rows = [[83, 0, 0.5], [80, 31, 0.5], [72, 32, 1], [71, 29, 1], [67, 28, 1], [66, 20, 1], [64, 18, 1],
    [64.5, 15, 1], [62, 14, 0.8], [61, 6, 0.8], [59, 5, 0.7], [56, 0.4, 0.55], [54, 0.22, 0.4], [52, 0.18],
    [42, 0.18], [39, 0.23, 0.45], [37, 0.8, 0.55], [32, 5, 0.74], [31, 11, 0.74], [29, 12, 0.74], [29, 17, 0.8],
    [26, 18, 0.85], [23, 22, 1], [23, 28, 1], [21, 30, 1], [19, 31, 1], [13, 32, 0.6]].map(args => loop(...args))
  courses(b, rows, [rust, ochre, clay, iron, rust, clay, iron, ochre, rust, iron, clay, buff, sea(0x77ae8b), sea(0x427e76),
    sea(0x89b996), sand(0xfad495), clay, rust, ochre, iron, clay, rust, iron, rust, ochre, clay], false)
  // Close off the exposed section at each end of the water channel.
  for (const i of [0, 106]) {
    const wall = rows.map(r => r[i])
    wall.push([wall.at(-1)[0], 0, wall.at(-1)[2]])
    const faces = THREE.ShapeUtils.triangulateShape(wall.map(([x, y]) => new THREE.Vector2(x, y)), [])
    triangles(b, iron, faces.flatMap(([a, c, d]) => [wall[a], wall[c], wall[d]]))
  }
  const top = rows.at(-1)
  fan(b, clay, top, [0, 32, 0])
  outcrop(b, 0, 7, 19, 26, 35, [[0, 1], [0.78, 0.89], [0.9, 0.81, 1], [1, 0.56, 2]], [iron, rust, ochre], { n: 41 })
  outcrop(b, 1, 29, 12, 29, 29, [[0, 1], [0.7, 0.84, 1], [0.92, 0.69, 2], [1, 0.42, 1]], [rust, clay, ochre], { n: 38 })
}

function antelope(b) {
  const tints = [0x9e4441, 0xba5141, 0xe87548, 0xf38f54, 0xd36146, 0xf6955f, 0xffab6f, 0xf49765, 0xe78459].map(red)
  // The slot twists in two directions: in plan along the wash and across the height of each fin.
  for (const side of [-1, 1]) {
    const colors = list(34, i => tints[Math.floor(i / 4)])
    colors.push(ochre, clay, rust, iron)
    if (side < 0) colors.reverse()
    cut(b, 73, colors, t => {
      const z = 45 * t - 22.5, crest = 18 + 1.35 * sin(z * 0.48 + side) + sin(z * 0.26) * side
      const wall = list(35, i => {
        const u = i / 34, lip = u ** 7 * 4 + 3.9 * bell((z + 23) / 4.8)
        const fold = 1.4 * sin(0.58 * z + 4 * u) + 0.86 * cos(0.8 * z - 7 * u) + 1.3 * sin(12 * u + z * 0.24)
        const slit = 2.2 * sin(z * 0.28 + 0.8) + 1.8 * sin(u * 7 - z * 0.42)
        const x = slit + side * (max(1.38, 3.4 + fold * 0.74 + u * cos(4 * u + side) - 0.23 * cos(52 * u)) + lip)
        return [x, u * crest + sin(u * PI) * (1.43 * sin(z * 0.35 + side + u * 2) + 0.67 * cos(z * 0.81)), z]
      })
      wall.push([side * 16, crest + 0.6, z], [side * 19, crest - 1.4, z], [side * 20, 7, z], [side * 22, 0, z])
      return side < 0 ? wall.reverse() : wall
    }, false, 4.5)
  }
  ground(b, sand(0xfacb94), 25, 29, 0.09)
  scree(b, 5123, [rust, clay, buff], -13, -23.5, 6, 1.9, 1.1, 20)
  scree(b, 735, [clay, buff], 15, -23, 4, 1.7, 1.7, 17)
}

function theWave(b) {
  // Cross-bedded Navajo sandstone: narrow alternating laminae rising out of a curling trough.
  const palette = [0xd67750, 0xf19867, 0xf1ad78, 0xffdc9e, 0xc36643, 0xf6c48f, 0xe68c59].map(red)
  const bands = [0, 1, 1, 3, 4, 2, 5, 6, 6, 3, 1, 0, 5, 2, 3, 6, 4, 5]
  const colors = [rust, ...list(102, i => palette[bands[i % bands.length]]), iron]
  cut(b, 55, colors, t => {
    const z = t * 43 - 21.5, bend = 5 * sin(5.5 * t - 0.8), roll = 1.9 * cos(z * 0.31)
    const row = list(103, i => {
      const u = (i - 51) / 51, q = u + 0.07 * sin(u * 9 + t * 5) * (1 - u * u)
      const crest = 9 + 2.5 * sin(z * 0.28 + u * 5) + 4.2 * t
      const x = bend * (1 - q * q) + q * 28 + roll * sin(q * 7)
      const y = 0.17 + (0.35 + 0.25 * sin(z * 0.6)) * abs(q) + crest * sin(q * 2.2) ** 2
      return [x, max(0.13, y + 0.075 * sin(i * 2.7) + t ** 4 * 3), z]
    })
    return [[-31, 0, z], ...row, [31, 0, z]]
  }, false, 5)
  ground(b, sand(0xf5c38b), 37, 28)
  for (const [x, z, w, h] of [[-21, 23, 12, 15], [-7, 25, 10, 8], [11, 24, 13, 18], [24, 23, 10, 13]]) {
    outcrop(b, x, z, w, 7, h, [[0, 1], [0.61, 0.85, 1], [0.72, 0.82, 2], [0.76, 0.77, 1], [0.93, 0.6, 3], [1, 0.38, 2]],
      [rust, clay, ochre, buff], { n: 28, warp: 0.12, square: 2, lean: 0.2 })
  }
}

function monumentValley(b) {
  ground(b, sand(0xe4a572), 94, 55)
  const beds = [[0, 1, 0], [0.08, 0.83, 1], [0.185, 0.63, 2], [0.21, 0.61, 1], [0.32, 0.48, 2], [0.36, 0.46, 3],
    [0.45, 0.45, 0], [0.73, 0.425, 3], [0.84, 0.4, 1], [0.9, 0.36, 2], [0.92, 0.39, 0], [0.98, 0.38, 1], [1, 0.34, 1]]
  const tints = [rust, clay, iron, red(0xcd6441)]
  // West and East Mittens: their narrow thumbs sit on much lower saddles.
  for (const [x, z, s, h, w] of [[-55, -3, 1, 51, 30], [5, 19, -1, 46, 26], [57, -1, 0, 38, 33]]) {
    outcrop(b, x, z, w, 20, h, beds, tints, { n: 44, warp: 0.017, square: 5, flat: true, flute: 0.16, angle: -7 * s })
    if (s) {
      outcrop(b, x + s * w * 0.69, z, 10.4, 11, 0.88 * h, [[0, 1], [0.27, 0.65, 1], [0.4, 0.39, 2],
        [0.58, 0.34, 0], [0.83, 0.27, 3], [0.95, 0.25, 1], [0.97, 0.28], [1, 0.21]], tints,
      { n: 22, warp: 0.022, flat: true, lean: -0.07 * s, square: 3.5 })
      outcrop(b, x + s * w * 0.5, z, 17, 13, h * 0.43, [[0, 1], [0.69, 0.63, 1], [0.8, 0.6, 2], [1, 0.45]], tints, { n: 21 })
    }
    // Narrow buttresses separated by vertical joints in the sandstone.
    for (let i = -2; i <= 2; i++) {
      outcrop(b, x + w * i * 0.134, z - 7.5, w * 0.21, 7, h * (0.73 + 0.185 * cos(i * 3 + x)), beds, tints,
        { n: 11, square: 4, warp: 0.018, flat: true, lean: -0.08 * i })
    }
  }
  scree(b, 31, [iron, rust, ochre], -12, -29, 53, 8, 1.7, 43)
  const rand = rng(319)
  for (let i = 0; i < 31; i++) clump(b, i % 2 ? turf : bush, rand() * 130 - 65, 0, -42 + rand() * 26, 0.4 + rand() * 1.12)
}

function delicateArch(b) {
  ground(b, clay, 25, 15)
  // Tilted thin left leg, a tall vaulted opening and the characteristic abrupt, heavy shoulder.
  portal(b, [
    [-11.6, 0, -5.3, 0, -0.5, 4.7, 1], [-10, 2.3, -5.7, 2, -0.4, 3.4, 0], [-9.3, 5, -5.8, 5, -0.15, 2.62, 0],
    [-8.65, 9, -5.68, 8.6, 0.1, 2.33, 2], [-8.36, 12, -5.1, 11, 0.48, 2.1, 0], [-7.69, 15.3, -4.13, 13, 0.63, 2.23],
    [-6.25, 17.93, -3.1, 13.94, 0.7, 2.14], [-4.1, 19.68, -1.7, 14.49, 0.8, 2.31], [-0.5, 20.25, 0.8, 14.8, 0.75, 2.68],
    [3.7, 19.44, 2.9, 14.31, 0.4, 3.17], [6.65, 17.25, 4.42, 12.94, 0.26, 3.09], [7.71, 15.25, 5.32, 11.57, 0.2, 2.98],
    [8.52, 12.9, 5.84, 10.1, 0.1, 3.3, 2], [9.07, 8.45, 5.97, 8.02, 0, 3.17], [10.33, 6.1, 5.8, 6.06, 0, 3.82],
    [11.77, 3.7, 5.33, 3.22, 0.17, 4.65, 1], [15.1, 0, 4.41, 0, 0.3, 6.2],
  ], [rust, clay, red(0xe38853)], { square: 0.82, rough: 0.047, n: 42, steps: 5 })
  // Eroded remnants of the fin continue down the slickrock.
  for (const [x, z, rx, h] of [[-12.5, 0.2, 5.3, 1.72], [12, 1, 4.5, 4.76], [16.4, 1.6, 5.3, 1.35], [17.8, -2, 4.1, 0.53]]) {
    outcrop(b, x, z, rx, 4.45, h, [[0, 1], [0.38, 0.74, 1], [0.52, 0.69, 2], [0.87, 0.54, 1], [1, 0.34]], [rust, clay, ochre], { n: 31, lean: -0.28 })
  }
  scree(b, 42, [rust, clay], -12, -4, 6, 2.3, 0.71, 25)
}

function bryce(b) {
  ground(b, sand(0xffc694), 67, 41)
  const palette = [clay, red(0xf4894d), ochre, chalk, red(0xe76f3b)]
  const rand = rng(92437)
  // Fin remnants in several retreating rows, each fractured into a different skyline.
  for (const [x, z, count, h, width, yaw] of [[-36, 14, 8, 38, 36, -21], [6, 24, 8, 46, 40, 6], [40, 8, 7, 33, 30, -32],
    [-33, -10, 6, 23, 28, 22], [18, -9, 6, 19, 27, -31]]) {
    b.at(x, 0, z, yaw, () => {
      outcrop(b, 0, 0, width * 0.7, 10, h * 0.63, [[0, 1], [0.35, 0.91, 1], [0.8, 0.78], [1, 0.66, 2]], palette, { square: 4, n: 32, warp: 0.17 })
      for (let i = 0; i < count; i++) {
        const r = 3.3 + 2 * rand(), H = h * (0.67 + 0.49 * rand()), cap = rand() * 0.44 + 0.28
        outcrop(b, width * (i / (count - 1) - 0.5), 3 * rand() - 3.3, r, r * 1.3, H,
          [[0, 1.45, 1], [0.34, 1.01, 4], [0.57, 0.9, 1], [0.65, 0.74, 0], [0.7, 0.81, 2], [0.74, 0.65, 1],
            [0.81, 0.69, 0], [0.9, cap * 0.78, 2], [0.94, cap, 3], [1, cap * (0.23 + rand() * 0.6), 3]], palette,
          { n: 13, rough: 0.19, warp: 0.043, lean: rand() * 0.48 - 0.24, flute: 0.13 })
      }
    })
  }
  // Thor's Hammer: very thin waist and a perched, squared-off cap.
  outcrop(b, -6, -21, 10, 9, 32, [[0, 1], [0.25, 0.56, 1], [0.45, 0.41, 4], [0.69, 0.27, 1], [0.84, 0.18, 2],
    [0.88, 0.23, 1], [0.91, 0.48, 2, 0.35, -0.08], [0.98, 0.47, 3, 0.31, -0.11], [1, 0.32, 3]], palette, { square: 4, n: 29, warp: 0.022 })
  for (const [x, z, h] of [[-45, -19, 7], [-42, -21, 5], [-28, -24, 8], [8, -18, 5], [26, -21, 8], [36, -17, 6], [39, -15, 4], [52, -11, 5]]) fir(b, x, 0, z, h)
}

// ---- Columnar joints and the South American escarpments ----

function devilsTower(b) {
  ground(b, leaf(0xb7af70), 73, 58)
  const basalt = [grey(0xa78870), grey(0xbfa68b), grey(0x887967), grey(0xaaa18b)]
  const rand = rng(272)
  outcrop(b, 0, 0, 49, 44, 27, [[0, 1], [0.36, 0.81, 2], [0.76, 0.57], [1, 0.44, 2]], basalt, { n: 72, square: 2, flat: true })
  outcrop(b, 0, 0, 28, 22, 75, [[0, 1], [0.51, 0.85, 2], [0.93, 0.74, 3], [0.987, 0.72], [1, 0.66, 3]], basalt,
    { n: 54, square: 2, warp: 0.014, rough: 0.047 })
  // Polygonal columns bend outwards and break off at different levels at the foot.
  for (let i = 0; i < 62; i++) {
    const a = i * TAU / 62, h = 70 + 4.7 * rand() - 3.5 * sin(a * 3), r = 1.36 + 0.72 * rand()
    b.at(0, 0, 0, -a * 180 / PI, () => {
      const d = 1 - 0.16 * cos(a) ** 2
      const line = [[0, 36 * d], [h * 0.19, 30 * d], [h * 0.37, 27 * d], [h * 0.64, 23 * d], [h * 0.93, 21 * d], [h, 20 * d]]
      const rows = line.map(([y, z], j) => list(6, (_, t) => [r * sin(t * TAU), y, z + r * cos(t * TAU) * (1.6 - j * 0.066)]))
      courses(b, rows, line.map(() => basalt[i % 4]), true, true)
      fan(b, basalt[3], rows.at(-1), [0, h + 0.36, 20 * d])
      const stub = 20 + 30 * rand()
      b.tilt(0, 0.43, 34 * d, [-9, 0, 0], () => b.post(basalt[i % 3], 0, 0, 0, 2.45, 1.6, stub, 6))
    })
  }
  for (let i = 0; i < 38; i++) {
    const a = TAU * rand(), r = 38 + 13 * rand()
    fir(b, sin(a) * r, 0, cos(a) * r, 4 + rand() * 8)
  }
  scree(b, 9, basalt, 0, -36, 33, 11, 3.8, 41)
}

function fortaleza(b) {
  ground(b, pine, 90, 67)
  const colors = [leaf(0x557c3e), leaf(0x738b53), grey(0x967964), grey(0x695b51), grey(0xb49177), leaf(0x8ca85b), leaf(0xbccb68)]
  // Long grassy tablelands ending in ribs of jointed brown basalt. The two rims diverge.
  for (const s of [-1, 1]) {
    const layers = [[0, 0, 0], [4, 9, 1], [10, 14, 0], [17, 26, 2], [19, 34, 3], [18, 35, 4], [19, 38, 2],
      [19, 47, 3], [21, 48, 2], [22, 57, 1], [24, 58, 2], [24, 65, 5], [25, 66, 6], [36, 67, 6], [52, 65, 1], [59, 0]]
    const palette = layers.slice(0, -1).map(l => colors[l[2]])
    cut(b, 91, s > 0 ? palette : palette.reverse(), t => {
      const z = 95 * t - 47.5, spur = 8 * sin(0.134 * z + s) + 2.4 * cos(0.39 * z + s) + 0.85 * cos(2 * z)
      const rim = 0.85 + 0.13 * s + 0.06 * cos(0.13 * z) - 0.3 * bell((z + 48) / 15)
      const row = layers.map(([d, y]) => {
        const x = 10 + 7 * sin(z * 0.08) * s + d + spur * min(1, y / 22) * min(1, (59 - d) / 20) + 5 * (1 - t)
        return [s * x, y * rim, z]
      })
      return s < 0 ? row.reverse() : row
    }, true, 13)
  }
  const rand = rng(551)
  for (let i = 0; i < 122; i++) {
    const z = rand() * 98 - 49, x = 7 * sin(z * 0.08) + (i % 2 ? 1 : -1) * (6 + rand() * 7), r = 1.7 + 3.5 * rand()
    clump(b, [turf, pine, bush][i % 3], x, r * 0.43, z, r)
  }
  b.skin(sea(0x719b85), 5, 65, (u, t) => {
    const z = t * 108 - 54
    const y = t === 0 || t === 1 || u === 0 || u === 1 ? 0 : 0.23 + 0.02 * sin(z + u)
    return [7 * sin(0.08 * z) + (0.5 - u) * 4.4 + 0.79 * sin(0.42 * z), y, z]
  })
}

function atacama(b) {
  ground(b, sand(0xc68a6a), 90, 60)
  const salt = grey(0xffefd7), purplish = grey(0xa46e66)
  // The Amphitheatre's ribbed crescent and pale veins of evaporites.
  const layers = [[0, 0, rust], [7, 4, purplish], [11, 7, salt], [12, 8, clay], [18, 11, purplish], [21, 17, rust],
    [22, 24, iron], [23, 26, ochre], [24, 30, buff], [25, 31, salt], [27, 32, purplish], [34, 25, iron], [47, 0]]
  b.at(0, 0, 0, 90, () => cut(b, 134, layers.slice(0, -1).map(l => l[2]), t => {
    const x = 66 - 132 * t, bend = 15 - 29 * (x / 66) ** 2
    return layers.map(([d, y]) => {
      const wall = 2.5 * sin(0.32 * x - y * 0.066) + 1.3 * cos(1.7 * x) + 0.5 * sin(2.4 * x + y)
      return [bend + d + wall - 15, y * (0.88 + 0.18 * cos(x * 0.058) + 0.14 * sin(x * 0.33) + 0.07 * cos(x)), -x]
    })
  }, true))
  // Deep sand rests against the cliff; a narrow tilted knife edge separates its two faces.
  b.at(0, 0, -20, 105, () => cut(b, 72, [sand(0xe5a46f), sand(0xf5c587), sand(0xbc714e)], t => {
    const z = 80 * t - 40, h = 1.4 + 20 * sin(t * PI) ** 1.2, x = 4 * sin(t * 8)
    return [[x - h * 1.59, 0, z], [x - h * 0.5, h * 0.76, z], [x, h, z], [x + h * 1.41, 0, z]]
  }))
  // Las Tres Marías in the salt pan.
  for (const [x, z, h] of [[-49, -32, 7], [-44, -30, 11], [-39, -32, 9]]) {
    outcrop(b, x, z, 4.5, 4, h, [[0, 1], [0.29, 0.82, 1], [0.42, 0.71, 2], [0.68, 0.51, 1], [0.85, 0.33, 2], [1, 0.22, 2]],
      [purplish, buff, salt], { lean: 0.19, rough: 0.27, flat: true })
  }
  scree(b, 17, [salt, buff, purplish], 1, -39, 61, 11, 1.57, 73)
}

function ischigualasto(b) {
  const dust = grey(0xc1ac96), ash = grey(0x9b8983), silt = grey(0x806765)
  ground(b, dust, 28, 22)
  // El Hongo has a pale, flaring stem below a nearly flat, dark, broken cap.
  outcrop(b, -2, -3, 5.5, 4.7, 8.6, [[0, 1], [0.17, 0.63, 1], [0.3, 0.47, 2], [0.34, 0.42, 0], [0.53, 0.33, 1],
    [0.64, 0.37, 0], [0.71, 0.51, 2], [0.76, 0.63, 3], [0.83, 1.05, 2, 0.93, -0.09], [0.94, 1.03, 3, 0.91, -0.1], [1, 0.88, 1]],
  [dust, ash, silt, grey(0x644d44)], { n: 58, square: 2.35, rough: 0.099, warp: 0.035, lean: 0.17, flute: 0.07 })
  const fins = [[-18, 6, 8, 9], [-10, 11, 8, 6.2], [0, 14, 11, 7.3], [11, 11, 9, 9.1], [19, 4, 6, 6.4]]
  for (const [x, z, r, h] of fins) {
    outcrop(b, x, z, r, r * 0.69, h, [[0, 1], [0.25, 0.81, 1], [0.32, 0.78, 0], [0.57, 0.54, 2], [0.61, 0.53, 3], [0.96, 0.32, 4], [1, 0.28, 4]],
      [dust, chalk, ash, iron, clay], { n: 42, square: 4, flute: 0.31, warp: 0.12, angle: -22, flat: true })
  }
  // Spherical concretions from the nearby Cancha de Bochas.
  const rand = rng(41)
  for (let i = 0; i < 24; i++) {
    const r = 0.23 + 0.49 * rand()
    b.ball(i % 3 ? silt : ash, 3 + rand() * 15, r * 0.94, rand() * 8 - 13, r, 10, 0.94)
  }
  scree(b, 81, [ash, dust, silt], -8, -8, 11, 6, 0.65, 35)
}

// ---- European shore, moorland, gorge and karst ----

function causeway(b) {
  tide(b, 27, 24, 0x33697a)
  const basalt = [0x514f50, 0x675f5a, 0x807467, 0x8e7c68, 0x665f57, 0x625e60].map(grey), rand = rng(1600)
  const lichen = grey(0xc3ac78), wet = grey(0x465059)
  // Joint centres on an offset hexagonal grid. Reuse jittered corners at the triple junctions.
  const r = 0.81, pitch = Math.sqrt(3) * r
  for (let j = -11; j <= 12; j++) for (let i = -10; i <= 10; i++) {
    const z = j * 1.5 * r, x = pitch * (i + 0.5 * (j & 1)), u = x - 3.3 * sin(z * 0.26)
    const edge = Math.hypot(u / 9.5, (z - 1) / 16) + 0.09 * sin(j + i * 0.4) + 0.085 * rand()
    if (edge > 1.07) continue
    const back = bell((z - 8) * 0.19) * bell((u + 1) * 0.2)
    const ridge = 3.5 * max(0, 1 - edge) + 4.3 * back + 1.6 * bell((x + 5) / 2.4) * bell((z + 4) / 4)
    const h = 0.32 + Math.floor((ridge + rand() * 0.8) * 2.4) / 2.4, tint = basalt[Math.floor(rand() * basalt.length)]
    const corners = list(6, (_, t) => {
      const X = x + sin(TAU * t) * r, Z = z + cos(TAU * t) * r
      return [X + 0.079 * sin(7 * X - 5 * Z), Z + 0.09 * cos(4 * X + 9 * Z)]
    })
    const rows = [[0, 1], [h - 0.104, 0.984], [h, 0.886]].map(([y, w]) => corners.map(([X, Z]) =>
      [mix(x, X, w), y + (y ? 0.044 * sin(4 * X + Z) : 0), mix(z, Z, w)]))
    courses(b, rows, [h < 1 ? wet : tint, h > 2.6 && rand() < 0.29 ? lichen : tint], true, true)
    fan(b, h < 0.84 ? wet : basalt[1 + (abs(j + i) % 4)], rows[2], [x, h - rand() * 0.063, z])
  }
  wash(b, -4, -10, 4, 3.6); wash(b, 2, -6, 3.9, 3.4); wash(b, 5, 6, 5.3, 5.9)
  scree(b, 57, basalt, 9.8, -5, 5, 8, 1.11, 34)
}

function haytor(b) {
  ground(b, leaf(0x9eab64), 38, 27)
  const moor = leaf(0xa19762), granite = [grey(0xccc6b8), grey(0xb3ada2), grey(0x98958e), grey(0x86867a)]
  outcrop(b, 0, 0, 29, 17, 3, [[0, 1], [0.59, 0.85], [1, 0.46]], [moor], { n: 58, warp: 0.17 })
  // Almost horizontal sheet joints. The large eastern mass and the lower outlier share a saddle.
  const towers = [[-14, -0.5, 5.6, 6, 12, 4, 15], [-7.3, 0, 5.2, 7, 16, 5, -12], [-0.9, 1, 4.9, 6.4, 15, 5, -7],
    [6, 2.3, 4.6, 4, 8.1, 3, 17], [13.5, 1.3, 5.3, 6.1, 10.9, 4, 21], [18, 2, 3.1, 4, 8.3, 3, -9]]
  for (const [x, z, w, d, h, count, angle] of towers) {
    for (let i = 0; i < count; i++) {
      const r = 1 - i * 0.05, y = h * i / count, height = h / count
      outcrop(b, x + 0.68 * sin(x + i), z + 0.37 * cos(x - i), w * r, d * r, height * 1.15,
        [[0, 0.73, 1], [0.15, 0.96], [0.34, 1], [0.84, 0.98], [0.96, 0.91, 2], [1, 0.7, 2]],
        [granite[(i + count) % 3], granite[3], granite[0]], { square: 4.8, rough: 0.11, angle, y, n: 24, warp: 0.081 })
    }
  }
  scree(b, 77, granite, -11, -9, 14, 5, 2.96, 33)
  scree(b, 71, granite, 14, -9, 8, 4, 2.1, 19)
  for (let i = 0; i < 21; i++) {
    const x = 25 * cos(i * 1.47), z = -17 + 3 * sin(i * 1.47)
    clump(b, i % 3 ? bush : leaf(0x916a77), x, 0, z, 0.63 + abs(sin(i)))
  }
}

function durdleDoor(b) {
  tide(b, 65, 38, 0x428e95)
  const limestone = [grey(0xb3a188), grey(0xd0bda0), grey(0x938776), grey(0xe0cda9)]
  // Saw-backed, inclined limestone fin, thick landward end and a low seaward toe.
  portal(b, [[-51, 0, -13, 0, 1, 9, 2], [-49, 12, -12, 6, 1, 10, 0], [-43, 26, -11.9, 10, 1.1, 9.3, 1],
    [-39, 39, -11.4, 13, 1.3, 8.5, 0], [-35, 38, -9, 16, 1.6, 8.2, 2], [-27, 31, -6, 19, 1.8, 7.3, 0],
    [-24, 33, -4, 21, 2, 7.1, 1], [-17, 30, -0.6, 22.4, 2, 6.1, 0], [-6, 32, 3.4, 23.3, 2, 6.2, 1],
    [1, 31, 7, 22, 1, 6.7, 0], [8, 28, 12, 20, 0.4, 6.8, 2], [13, 28.5, 15.6, 17, 0.1, 7.1, 0],
    [22, 24, 18.3, 13, 0, 6.2, 1], [27, 19.5, 19, 11, -0.6, 5.9, 0], [28, 14, 19.3, 8, -1.1, 6, 2],
    [38, 7, 18, 4, -1.7, 7.1, 1], [44, 0, 17, 0, -2.2, 7.5]], limestone, { square: 0.49, n: 36, rough: 0.093, flat: true })
  // The down-dip edges of the upended beds emerge along the flanks.
  for (const [x, h, w] of [[-45, 28, 6], [-40, 35, 5], [-34, 32, 4], [-29, 26, 4], [-24, 22, 3], [-20, 17, 3],
    [23, 16, 3], [27, 12, 2.7], [32, 10, 3.6], [36, 7, 3.4], [41, 5, 3]]) {
    outcrop(b, x, x < 0 ? -5 : -6.2, w, 5, h, [[0, 1], [0.44, 0.84, 1], [0.88, 0.55], [1, 0.22, 3]], limestone,
      { n: 17, lean: -0.63, square: 4, flute: 0.13, rough: 0.18, flat: true })
  }
  wash(b, -30, -1, 20, 11); wash(b, 30, -2, 14, 9)
  scree(b, 96, limestone, 43, -5, 7, 5, 2.8, 28)
}

function etretat(b) {
  tide(b, 89, 46, 0x4c958f)
  const white = grey(0xfaf2d8), pale = grey(0xe9e6d9), joint = grey(0xb2aba0)
  // Porte d'Aval: a green headland narrows to a long trunk over the sea.
  portal(b, [[-70, 0, -12, 0, 7, 19, 1], [-68, 31, -12.3, 12, 7, 19], [-65, 58, -11, 23, 7, 18],
    [-60, 63, -9, 27, 6, 18], [-38, 61, -6, 30, 6, 16, 1], [-24, 60, -3, 33, 5, 15], [-14, 56, 1, 35, 5, 13],
    [-1, 51, 6, 36, 4, 11], [10, 44, 10, 35.6, 2, 9, 1], [19, 40, 14, 33, 1, 8], [25, 30, 16, 28, 0, 7],
    [28, 20, 18, 18, 0, 6], [32, 8, 18, 8, 0, 7, 2], [34, 0, 16, 0, 0, 8]], [white, pale, joint],
  { n: 42, steps: 4, square: 0.39, rough: 0.046 })
  const beds = [[0, 1, 2], [0.07, 0.96, 0], [0.25, 0.9, 1], [0.26, 0.89, 0], [0.4, 0.9, 1], [0.412, 0.88, 0],
    [0.68, 0.89, 1], [0.699, 0.88, 0], [0.93, 0.86, 1], [0.96, 0.87, 3], [1, 0.74, 3]]
  for (const [x, z, w, d, h] of [[-54, 4, 16, 20, 65], [-36, 5, 14, 19, 64], [-25, 7, 11, 17, 62]]) {
    outcrop(b, x, z, w, d, h, beds, [white, joint, flint, turf], { n: 40, square: 4.3, warp: 0.015, rough: 0.05, flute: 0.075 })
  }
  // L'Aiguille stands clear of the arch, tapering to a split, asymmetric blade.
  outcrop(b, 49, -10, 11, 8, 53, [[0, 1, 2], [0.09, 0.94], [0.27, 0.73, 1], [0.285, 0.72], [0.59, 0.55, 1],
    [0.61, 0.51], [0.79, 0.41], [0.94, 0.26, 1], [1, 0.13]], [white, joint, flint], { square: 3.4, n: 46, lean: -0.26, flute: 0.18, warp: 0.033 })
  outcrop(b, 53, -11, 7, 6, 40, [[0, 1], [0.65, 0.6, 1], [0.72, 0.47], [1, 0.12]], [pale, joint], { lean: -0.6, n: 29, flat: true })
  wash(b, 49, -10, 11.6, 8); wash(b, 25, 0, 10.7, 9.5); wash(b, -41, 4, 30, 21)
}

function verdon(b) {
  const limes = [grey(0xc4b49f), grey(0xf1dfc5), grey(0xada293), grey(0xded7c7), bush, pine]
  const layers = [[0, 0, 2], [1, 2, 1], [2, 11, 0], [1, 19, 2], [3, 22, 3], [4, 28, 4],
    [8, 30, 0], [9, 40, 1], [11, 51, 2], [14, 54, 1], [14, 63, 4], [17, 67, 5], [25, 69, 4], [38, 51, 5], [49, 0]]
  const bend = z => 9 * sin(z * 0.071) + 2.7 * sin(z * 0.164)
  for (const s of [-1, 1]) {
    const palette = layers.slice(0, -1).map(l => l[2]).map(i => limes[i])
    cut(b, 95, s < 0 ? palette.reverse() : palette, t => {
      const z = t * 119 - 59.5, w = 12 + 6 * cos(z * 0.091 + s) + 8 * (1 - t) ** 4
      const row = layers.map(([d, y]) => {
        const x = bend(z) + s * (w + d + 2 * sin(z * 0.46 + y * 0.051) + 1.1 * cos(z * 1.36 - y * 0.08))
        const h = 0.7 + 0.11 * sin(0.18 * z + s) + 0.27 * t + 0.21 * s * sin(z * 0.07)
        return [x, y * h, z]
      })
      return s < 0 ? row.reverse() : row
    }, true, 12)
    const rand = rng(314 + s)
    for (let i = 0; i < 39; i++) {
      const z = rand() * 117 - 58.5, h = 0.7 + 0.11 * sin(0.18 * z + s) + 0.27 * ((z + 59.5) / 119) + 0.21 * s * sin(z * 0.07)
      const x = bend(z) + s * (33 + 6 * cos(z * 0.091 + s) + 8 * (0.5 - z / 119) ** 4)
      fir(b, x, max(0, h * 62 - 3), z, 9 + rand() * 8)
    }
  }
  b.skin(sea(0x42c6b7), 12, 95, (u, t) => {
    const z = t * 119 - 59.5
    return [bend(z) + (0.5 - u) * (48 + 16 * (1 - t) ** 4), t === 0 || t === 1 ? 0 : 0.21 + 0.036 * sin(z * 1.3 + u), z]
  })
  scree(b, 109, limes.slice(0, 3), -13, -32, 5, 11, 3.5, 29)
  scree(b, 118, limes.slice(0, 3), 15, 17, 5, 10, 2.3, 31)
}

// Outside and inside of a cave vault. Roll the two exposed lips towards the opening.
function gallery(b, w, h, d, surface, inside, profile) {
  const n = 48, slices = list(36, j => {
    const z = (j / 35 - 0.5) * d
    const arc = outer => list(n + 1, i => {
      const a = i * PI / n, q = sin(a), p = cos(a)
      const [x, y] = profile(p, q, z)
      const X = outer ? 1.36 * p + 0.041 * sin(23 * a + z) : x
      const Y = outer ? 1.38 * q ** 0.62 * (1 + 0.04 * sin(11 * a - z * 0.5)) : y
      return [w * X, i === 0 || i === n ? 0 : h * Y, z]
    })
    return [arc(false), arc(true)]
  })
  for (const k of [0, 1]) {
    const rows = list(n + 1, i => slices.map(slice => slice[k][i]))
    courses(b, k ? rows.reverse() : rows, rows.map(() => k ? surface : inside), false)
  }
  for (const s of [-1, 1]) {
    const [lower, upper] = s < 0 ? slices[0] : slices.at(-1)
    const rows = [0, 0.17, 0.43, 0.84, 1].map(t => {
      const arc = lower.map(([x, y, z], i) => {
        const [X, Y] = upper[i], rough = 0.14 + 0.055 * sin(i * 0.84 + s) + 0.027 * cos(i * 2.33 + t * 4)
        return [mix(x, X, t), mix(y, Y, t), z + s * w * rough * sin(t * PI)]
      })
      return s > 0 ? arc.reverse() : arc
    })
    courses(b, rows, [inside, inside, surface, surface], false, true)
  }
}

function postojna(b) {
  const flow = grey(0xe0bf98), honey = grey(0xe3aa70), milk = grey(0xfff8ea), cave = grey(0x756354)
  ground(b, grey(0x9a8673), 29, 25)
  gallery(b, 17, 16, 33, cave, grey(0xa68870), (p, q, z) =>
    [p * (1 + 0.083 * cos(12 * q + 0.65 * z)), q ** 0.76 * (0.93 + 0.047 * sin(9 * p - 0.57 * z) + 0.035 * cos(21 * p + z))])
  // Brilliant and its ochre companion. The bright calcite folds finish in small lobes.
  const calcite = [[0, 1], [0.12, 0.79], [0.25, 0.64], [0.29, 0.71], [0.36, 0.57], [0.58, 0.43], [0.62, 0.47],
    [0.67, 0.4], [0.84, 0.24], [0.93, 0.23], [1, 0.09]]
  for (const [x, z, r, h, color] of [[-5, -7, 3.7, 8.2, milk], [-9, -5.5, 3.4, 12, honey], [8, -3, 4, 10, flow],
    [11, 8, 3.4, 13, honey], [-6, 10, 2.4, 6, flow], [6, 13, 2.4, 4.6, milk]]) {
    outcrop(b, x, z, r, r * 0.83, h, calcite, [color], { n: 27, flute: 0.27, square: 2, rough: 0.09, lean: 0.19 })
  }
  const rand = rng(417)
  for (let i = 0; i < 87; i++) {
    const x = 24 * rand() - 12, z = 29 * rand() - 14.5, r = 0.24 + 0.66 * rand(), h = 1.1 + rand() * 5.7
    const roof = 18 * (1 - (x / 18) ** 2) ** 0.38
    outcrop(b, x, z, r, r, h + 1.6, [[0, 0.06], [0.22, 0.26], [0.68, 0.64], [0.86, 1], [1, 1.56]], [i % 3 ? flow : honey],
      { y: roof - h - 1.6, n: 8, square: 2, lean: 0.32 })
  }
}

// ---- Wind, salt, chalk and limestone in Africa ----

// A knife edge between the convex windward slope and the steeper slip face.
// The crest is a curve in plan as well as a sequence of varying heights.
function dune(b, x, z, turn, length, colors, ridge) {
  const faces = [-1, -0.81, -0.6, -0.46, -0.32, -0.21, -0.11, -0.04, 0, 0.1, 0.3, 0.55, 0.8, 1]
  b.at(x, 0, z, turn, () => cut(b, 61, faces.slice(0, -1).map(u => colors[u < -0.11 ? 0 : u < 0 ? 1 : 2]), t => {
    const [center, h, windward, lee] = ridge(t), a = (t - 0.5) * length
    return faces.map(u => {
      const rise = u < 0 ? 1 - abs(u) ** 1.43 : 1 - u
      return [center + u * (u < 0 ? windward : lee), h * rise, a]
    })
  }))
}

function sahara(b) {
  const gold = sand(0xf6bd6d), light = sand(0xffda8b), amber = sand(0xe69746), bronze = sand(0xcf7334)
  ground(b, gold, 92, 75)
  // Sinuous main ridge and opposing, horned barchans on its apron.
  dune(b, -4, 17, 74, 148, [gold, light, amber], t => {
    const q = sin(t * PI) ** 0.78, h = 0.2 + q * (26 + 9 * sin(t * 9 - 0.4) + 10 * t)
    return [13 * cos(t * 7) + 5.5 * sin(t * 11), h, 5 + h * 1.81, 3 + h * 1.35]
  })
  for (const [x, z, a, l, w, h] of [[-43, -30, -101, 63, 24, 15], [20, -32, -64, 83, 34, 20], [60, 10, -151, 59, 23, 14],
    [-39, 38, 77, 71, 31, 16], [25, 45, 99, 73, 21, 12]]) {
    dune(b, x, z, a, l, [amber, gold, bronze], t => {
      const p = t * 2 - 1, shape = (1 - p * p) ** 1.35 * (1 - p * 0.33)
      return [w * (0.82 * p * p - 0.2), 0.16 + h * shape, 2 + w * shape, 1 + h * 1.4 * shape]
    })
  }
  // Smaller wind-ripples carry the foreground down into the interdune hollow.
  for (let i = 0; i < 9; i++) {
    b.skin(i % 3 ? gold : light, 28, 4, (t, u) => {
      const x = t * 37 - 23, z = -60 + 0.08 * x + 1.3 * cos(0.26 * x) + i * 1.45
      return [x, sin(PI * t) * sin(PI * u) * 0.48, z - u * 2.2]
    })
  }
}

function deadvlei(b) {
  const burnt = sand(0xd56333), orange = sand(0xf49546), shade = sand(0xbb4027), pan = grey(0xfff0d7)
  ground(b, burnt, 88, 66)
  // Big Daddy's steep red slip face, rim of low orange dunes and the bleached clay pan.
  dune(b, 3, 33, 94, 143, [burnt, orange, shade], t => {
    const k = sin(t * PI), h = 0.5 + 48 * k ** 1.2 * (0.83 + 0.17 * cos(13 * t - 8.3))
    return [9 * cos(t * 5), h, 3 + 0.69 * h, 4 + 0.92 * h]
  })
  for (const s of [-1, 1]) dune(b, s * 59, -1, 21 * s, 91, [orange, orange, burnt], t => {
    const h = 0.4 + (14 + s * 6) * sin(t * PI) ** 1.6
    return [5 * sin(t * 8), h, 1 + 1.36 * h, 3 + 1.24 * h]
  })
  b.at(0, 0, -29, 0, () => ground(b, pan, 54, 29, 0.23, { square: 2, rough: 0.076 }))
  const dead = grey(0x392c2b), bark = grey(0x644337)
  // Repeated forks, with a different wind twist and broken branch lengths on each tree.
  for (const [x, z, h, yaw] of [[-29, -26, 13, 24], [-15, -20, 7, 147], [-9, -38, 14, -15], [10, -27, 11, 211],
    [22, -35, 9.5, 151], [34, -22, 16, -24], [7, -13, 5, 37], [-37, -37, 5, 169]]) {
    const rand = rng(h * 73 + yaw)
    b.at(x, 0, z, yaw, () => {
      const branch = (from, to, w, count) => {
        b.beam(w < 0.016 ? bark : dead, from, to, w, w, 6)
        if (count === 0) return
        b.ball(dead, ...to, w * 0.53, 6)
        for (const s of [-1, 1]) {
          const a = yaw + rand() * 2.7 + count, r = count * (0.043 + 0.04 * rand())
          branch(to, [to[0] + s * cos(a) * r, to[1] + r * (0.31 + rand()), to[2] + s * sin(a) * r], w * 0.63, count - 1)
        }
      }
      b.post(dead, 0, 0, 0, 0.059, 0.032, 0.33, 7)
      branch([0, 0.29, 0], [0.07, 0.54, 0.03], 0.064, 3)
      branch([0, 0.19, 0], [-0.16, 0.39, 0], 0.041, 2)
    }, h)
  }
}

function whiteDesert(b) {
  ground(b, sand(0xf4dbb1), 35, 27)
  const white = grey(0xfffcef), cream = grey(0xf6dec0), beige = grey(0xd0a47c)
  // The Chicken and the Mushroom: chalk carved into a projecting beak, fan tail and toadstool.
  outcrop(b, 8, 0, 5.9, 4.8, 12, [[0, 1.28, 2], [0.11, 0.63, 1], [0.29, 0.32, 0], [0.48, 0.26, 1], [0.61, 0.32, 0],
    [0.7, 0.44, 1], [0.74, 0.87, 0, 0.82, -0.07], [0.81, 1.06, 0, 1, -0.08], [0.91, 0.93], [0.98, 0.73], [1, 0.41]],
  [white, cream, beige], { n: 62, warp: 0.032, square: 2.3, rough: 0.069, lean: 0.13 })
  outcrop(b, -8, -1, 5.8, 3.6, 8.5, [[0, 1.21, 2], [0.12, 0.66, 1], [0.33, 0.52], [0.49, 0.69], [0.57, 0.99],
    [0.73, 1.02, 0, 0.97, -0.08], [0.84, 0.73], [1, 0.45, 0, 0.65, 0.18]], [white, cream, beige], { n: 51, lean: 0.14 })
  block(b, white, -4.7, 5.3, -1.2, 1.86, 2, 5.6, 7, { n: 28, square: 2.1, lean: 0.11 })
  block(b, cream, -3.2, 8, -1, 1.3, 1, 1.06, -11, { n: 24, lean: -0.44 })
  block(b, white, -12, 4.2, -1, 2.6, 2.2, 4.8, -8, { n: 29, lean: -0.54, square: 3.6 })
  for (const [x, z, r, h] of [[-23, 9, 10, 4], [-8, 17, 15, 5.9], [9, 18, 12, 4.5], [21, 4, 9, 5.7], [19, -10, 7, 2.6]]) {
    outcrop(b, x, z, r, r * 0.74, h, [[0, 1, 2], [0.13, 0.86, 1], [0.52, 0.57], [0.76, 0.42], [1, 0.28]],
      [white, cream, beige], { n: 39, warp: 0.16, rough: 0.21, flute: 0.17, lean: -0.13 })
  }
  scree(b, 51, [white, cream], 1, -9, 21, 7, 1.28, 61)
}

function tsingy(b) {
  const stone = [grey(0x534e49), grey(0x857f77), grey(0xb3ada3), grey(0xd5ccba)]
  ground(b, leaf(0x5b7346), 45, 35)
  const rand = rng(919)
  // Closely spaced limestone blades along two main fracture directions, with a wooded grike.
  for (const [x, z, angle, count, h] of [[-28, 10, 18, 12, 27], [-17, 8, 23, 13, 36], [-24, -16, 17, 9, 21],
    [-10, -15, 17, 9, 19], [6, 9, -12, 10, 29], [16, 12, -9, 12, 41], [27, 7, -12, 12, 29], [14, -14, -28, 9, 24], [27, -16, -31, 7, 18]]) {
    b.at(x, 0, z, angle, () => {
      outcrop(b, 0, 0, 6, 12.5, h * 0.53, [[0, 1], [0.75, 0.88, 1], [1, 0.63, 1]], stone, { square: 5, n: 16, warp: 0.25, flat: true })
      for (let i = 0; i < count; i++) {
        const H = h * (0.52 + rand() * 0.59), r = 1.4 + rand() * 2
        outcrop(b, (i % 3 - 1) * 2.94 + rand(), (Math.floor(i / 3) - 1.5) * 5.4 + rand(), r, 4, H,
          [[0, 1.05], [0.4, 0.96, 1], [0.64, 0.79, 2], [0.82, 0.39, 2], [0.94, 0.17, 3], [1, 0.033, 3]], stone,
          { n: 9, angle: -9 + rand() * 18, rough: 0.23, warp: 0.042, lean: rand() * 0.77 - 0.41, flat: true, square: 1.6 })
      }
    })
  }
  for (let i = 0; i < 43; i++) {
    const z = rand() * 47 - 23, x = -2 + 5 * rand() - 0.14 * z, r = 1.7 + rand() * 2.3
    clump(b, [bush, pine, turf][i % 3], x, 0, z, r, r * 1.56)
  }
}

function matobo(b) {
  const gneiss = [grey(0xcba078), grey(0xae805f), grey(0x90614d), grey(0xb69071)]
  ground(b, leaf(0xc5ac69), 38, 25)
  // The balancing rocks of Mother and Child, with a broad overhanging cap and small perched block.
  const stack = [[-7, 0, 0, 17, 12, 5, -12], [-9, 3.6, 1, 8.5, 6.1, 6.8, 18], [-7.8, 9.2, 1, 6.5, 5.6, 6.7, -6],
    [-7.9, 14.9, 0, 5.5, 5.3, 5.5, 9], [-6.6, 19.7, 0, 10, 6.3, 5, -4], [-3.6, 23.8, -0.4, 4.4, 3.5, 4.8, 17],
    [12, 0, 2, 14, 11, 6.3, 21], [13.5, 4.1, 3, 9.8, 8, 5.8, -21], [14.2, 8.9, 3, 7.3, 6.6, 7.5, 9], [13, 15.3, 3, 5, 4.5, 4, -26],
    [21, 2, 0, 7.6, 6.3, 8.1, 45], [-22, 0, 4, 8, 7, 7, -18], [-21, 5.4, 4.5, 6.4, 5.5, 4.9, 14]]
  stack.forEach(([x, y, z, r, d, h, a], i) => block(b, gneiss[i % 4], x, y, z, r, d, h, a,
    { n: 32, square: i % 2 ? 2.4 : 3.7, rough: 0.083, warp: 0.081, lean: i % 2 ? -0.13 : 0.09 }))
  scree(b, 34, gneiss, 2, -11, 19, 6, 3.2, 45)
  // Flat-topped thorn trees for scale.
  for (const [x, z, h] of [[-23, -10, 5], [24, -9, 6.1], [20, -13, 3.5], [28, 9, 7], [3, -15, 4]]) {
    b.post(shale, x, 0, z, h * 0.059, h * 0.042, h * 0.61, 7)
    for (let i = 0; i < 5; i++) {
      const X = x + sin(TAU * i / 5) * h * 0.39, Z = z + cos(TAU * i / 5) * h * 0.39
      b.beam(shale, [x, h * 0.56, z], [X, h * 0.89, Z], h * 0.06, h * 0.06, 6)
      clump(b, i % 3 ? bush : turf, X, h * 0.91, Z, h * 0.54, h * 0.17)
    }
  }
}

function aloba(b) {
  ground(b, sand(0xe8a360), 87, 53)
  const shades = [red(0xcb7344), red(0xea995b), red(0xbb5834), red(0xf2bc82)]
  // Ennedi's immense triangular window. Nearly straight east jamb under a much lower west shoulder.
  portal(b, [[-69, 0, -25, 0, 2, 18, 2], [-64, 20, -25, 13, 1, 19, 0], [-64, 39, -22, 22, 1, 17, 1],
    [-56, 48, -19, 29, 1, 16], [-52, 64, -15, 41, 1, 15], [-45, 66, -13, 47, 2, 13, 2], [-35, 68, -8, 53, 3, 13],
    [-21, 76, -4, 58, 4, 12], [-15, 84, 0, 63, 4, 12, 1], [2, 85, 5, 64, 4, 11], [14, 81, 10, 60, 4, 12, 1],
    [20, 72, 12, 54, 3, 13], [32, 67, 16, 47, 3, 13, 2], [36, 55, 19, 38, 2, 15], [42, 42, 22, 21, 1, 17, 1],
    [50, 25, 23, 13, 0, 18], [61, 0, 20, 0, 0, 23]], shades, { n: 42, rough: 0.091, flat: true, square: 0.55 })
  for (const [x, z, r, h] of [[-59, 1, 17, 53], [-46, -12, 14, 57], [-32, -14, 9, 36], [36, -10, 12, 39], [48, 0, 14, 31], [60, 6, 13, 25]]) {
    outcrop(b, x, z, r, r, h, [[0, 1.3], [0.24, 0.88, 2], [0.34, 0.75], [0.57, 0.68, 1], [0.63, 0.73, 2],
      [0.68, 0.62], [0.89, 0.61, 1], [0.94, 0.57], [1, 0.46, 3]], shades, { n: 29, flat: true, warp: 0.032, square: 3.6, flute: 0.13 })
  }
  scree(b, 791, shades, -39, -25, 25, 8, 4.1, 38)
  scree(b, 21, shades, 44, -21, 22, 9, 4.6, 35)
}

// ---- Sandstone, granite, tuff and karst in Asia ----

function wadiRum(b) {
  ground(b, sand(0xe98e51), 64, 42)
  const warm = [rust, iron, ochre, red(0xf6b485), red(0xd17a53)]
  // Rounded multi-storey sandstone domes like the massifs along the sides of the valley.
  // The change from dark red to cream above the wind-cut recess runs across adjacent domes.
  for (const [x, z, w, d, h] of [[-42, 15, 17, 15, 28], [-29, 19, 16, 16, 36], [-17, 23, 12, 12, 32],
    [6, 24, 15, 12, 26], [22, 21, 14, 14, 35], [35, 18, 13, 14, 32], [42, 11, 12, 14, 23]]) {
    const level = 17 / h
    outcrop(b, x, z, w, d, h, [[0, 1.06], [0.19, 0.9, 1], [0.32, 0.78, 4], [level - 0.08, 0.72, 1], [level - 0.035, 0.68],
      [level, 0.75, 2], [level + 0.038, 0.79, 3], [0.85, 0.64, 2], [0.95, 0.49, 3], [1, 0.31, 3]], warm,
    { square: 2.4, n: 37, warp: 0.031, flute: 0.18, rough: 0.13 })
  }
  // Umm Fruth's thin, almost level bridge on red sandstone ramps.
  b.at(0, 0, -9, 0, () => {
    portal(b, [[-33, 0, -8, 0, 0, 9], [-27, 8, -8, 4, 0, 7.5, 1], [-24, 14, -8.5, 8, 0, 7.5],
      [-17, 17, -8, 12, 0, 6, 2], [-10, 17, -6.7, 13.6, 0, 4], [-7, 16.7, -5, 14, 0, 2.9], [0, 16.4, 0, 14.3, 0, 2],
      [6, 16.4, 5, 14.1, 0, 2.8, 2], [10, 17.6, 7.2, 13.6, 0, 4.7], [15, 18, 8.6, 12, 0, 5.9, 1], [19, 16, 9.5, 8, 0, 6],
      [22, 10, 10.1, 5, 0, 6.7], [29, 0, 9.2, 0, 0, 8]], warm, { n: 34, square: 0.65, rough: 0.07 })
    for (const [x, z, r, h] of [[-27, 0, 12, 11], [-19, -4, 9, 14], [18, -3, 8, 12], [25, 1, 11, 6]]) {
      outcrop(b, x, z, r, 8, h, [[0, 1.06, 1], [0.16, 0.9], [0.24, 0.82, 2], [0.28, 0.83], [0.46, 0.6, 4],
        [0.65, 0.51, 1], [0.71, 0.58, 2], [0.92, 0.43], [1, 0.29, 2]], warm, { lean: -0.3 * Math.sign(x), n: 24, rough: 0.14 })
    }
  })
  scree(b, 254, warm, -18, -22, 19, 4, 2.5, 33)
  scree(b, 442, warm, 22, -19, 15, 5, 2.3, 31)
}

function cappadocia(b) {
  const tuff = [grey(0xe7c69f), grey(0xfbe7c4), grey(0xc8916e), grey(0xc9ac8e), grey(0x8e6e5e), grey(0x664c42)]
  ground(b, sand(0xf5dfb2), 49, 37)
  // Soft pale tuff is fluted around the bases of clusters. Dark basalt roofs protect the stems.
  const groups = [[-29, 8, 17, 14, 3], [-12, 17, 16, 12, 3], [7, 16, 13, 9, 2], [26, 9, 15, 13, 3],
    [-14, -9, 13, 10, 3], [16, -12, 11, 7, 2]]
  const rand = rng(8894)
  for (const [x, z, r, h, count] of groups) {
    outcrop(b, x, z, r, r * 0.84, h, [[0, 1], [0.39, 0.79, 1], [0.72, 0.65, 3], [1, 0.39, 0]], tuff,
      { n: 36, rough: 0.081, square: 2, flute: 0.19 })
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count + 0.58, X = x + sin(a) * r * 0.34, Z = z + cos(a) * r * 0.34
      const height = h * (1.66 + rand() * 0.97), w = r * (0.33 + rand() * 0.16), lean = sin(a) * 0.16
      outcrop(b, X, Z, w, w * 0.86, height, [[0, 1.1], [0.27, 0.95, 1], [0.48, 0.71], [0.52, 0.69, 2], [0.54, 0.64, 1],
        [0.66, 0.54, 3], [0.74, 0.46], [0.79, 0.44, 5], [0.82, 0.74, 4], [0.88, 0.66, 4], [0.96, 0.31, 4], [1, 0.11, 4]], tuff,
      { n: 23, square: 2.3, lean, warp: 0.024, rough: 0.094, flute: 0.079 })
    }
  }
  for (const [x, z, h] of [[-29, -14, 8], [-32, -12, 6], [-34, -9, 8], [0, -6, 6], [3, -9, 5], [31, -15, 7], [33, -17, 6]]) fir(b, x, 0, z, h)
  scree(b, 23, tuff, 2, -21, 24, 5, 1.1, 37)
}

function hampi(b) {
  const granite = [grey(0xcc8859), grey(0xefbd84), grey(0xd69363), grey(0xdaaa7b), grey(0xb5805f)]
  ground(b, sand(0xe9bd82), 55, 36)
  // Three piles of weathered pink granite. Distinct joints, bridging blocks and perched boulders.
  const stones = [[-36, 0, 9, 14, 11, 13, -22], [-20, 0, 8, 11, 12, 16, 15], [-29, 10, 9, 13, 7, 10, 6], [-38, 9, 9, 6, 7, 11, -25],
    [-26, 18, 9, 8, 7, 11, 11], [-23, 27, 9, 6.5, 6, 9, -38], [-13, 12, 9, 7, 8, 7, 21], [-10, 0, 7, 9, 8, 14, 31],
    [5, 0, 16, 14, 11, 12, 13], [14, 0, 10, 9, 12, 17, 7], [2, 10, 16, 9.8, 8, 9, 13], [15, 14, 12, 8, 7, 10, -11],
    [9, 19, 13, 11, 6.6, 7.5, -12], [8, 25, 13, 7.2, 6.3, 8, -46], [25, 0, 12, 13, 10, 11, 28], [32, 8, 11, 9, 9, 12, 14],
    [34, 18, 10, 8, 6, 7, 17], [40, 0, 4, 9, 8, 13, 6], [-25, 0, -10, 13, 7, 9, 3], [-18, 7, -9, 8, 5, 10, -26],
    [-8, 0, -8, 6, 7, 10, 25], [-12, 8, -8, 6, 7, 5.7, 15], [21, 0, -8, 12, 8, 7, -24], [24, 5.7, -9, 6, 6, 8, -10]]
  stones.forEach(([x, y, z, rx, rz, h, angle], i) => block(b, granite[i % 5], x, y, z, rx, rz, h, angle,
    { n: 21, square: 2.2 + 0.48 * (i % 5), lean: 0.17 * cos(i * 2.1), rough: 0.093, warp: 0.09 }))
  scree(b, 47, granite, -26, -17, 17, 5, 3.5, 29)
  scree(b, 63, granite, 27, -16, 14, 5.5, 3.1, 23)
  // Slender palms in the gaps below the tors; arching fronds taper to the tips.
  for (const [x, z, h] of [[-38, -7, 15], [-34, -10, 12], [1, -8, 13], [6, -6, 16], [33, -13, 14], [36, -10, 10]]) {
    b.at(x, 0, z, x, () => {
      b.post(['wood', 0x9f7756], 0, 0, 0, 0.34, 0.19, h, 7)
      b.ring(11, i => {
        const w = 3.6 + 0.93 * sin(7 * i)
        b.skin([turf, pine, bush][i % 3], 2, 5, (u, t) => [
          (u - 0.5) * (0.07 + 1.37 * sin(PI * t)), h + sin(PI * t) * (0.9 + 1.2 * (i % 2)) - 1.27 * t * t - 0.18 * abs(u - 0.5), -w * t,
        ], { both: true })
      })
    })
  }
}

function zhangjiajie(b) {
  ground(b, pine, 82, 55)
  const quartzite = [leaf(0x436a4d), grey(0x88776c), grey(0xb5a798), grey(0x8e8b80), leaf(0x668745), grey(0x655b57)]
  // Free-standing columns and the incompletely separated walls behind them.
  const columns = [[-60, 17, 13, 15, 54], [-46, 27, 13, 12, 76], [-26, 26, 17, 13, 85], [-2, 31, 15, 14, 60],
    [21, 28, 14, 13, 78], [36, 23, 11, 11, 88], [52, 18, 14, 13, 71], [65, 8, 9, 10, 42], [-48, -9, 13, 12, 52],
    [-33, -6, 8.5, 10, 67], [-8, -8, 12, 11, 98], [5, -3, 7, 8, 57], [29, -4, 12, 10, 69], [42, -8, 8, 8, 48],
    [17, -27, 9, 8, 31], [-20, -27, 9, 9, 26]]
  const rand = rng(2791)
  for (const [x, z, r, d, h] of columns) {
    const lean = 0.23 * sin(x + z), cap = 0.47 + rand() * 0.24
    outcrop(b, x, z, r, d, h, [[0, 1.29], [0.16, 1.03], [0.28, 0.89, 1], [0.4, 0.77, 3], [0.51, 0.69, 5], [0.54, 0.75, 1],
      [0.71, 0.74, 2], [0.76, 0.69, 3], [0.89, cap * 1.06, 1], [0.96, cap, 4], [1, 0.86 * cap, 4]], quartzite,
    { square: 3.6, n: 23, lean, warp: 0.035, angle: 0, flute: 0.19, rough: 0.19, flat: true })
    for (let i = 0; i < 6; i++) {
      const a = TAU * i / 6, w = 1.5 + 2.1 * rand()
      const X = x + r * (lean + 0.35 * cap * sin(a)), Z = z + d * 0.37 * cap * cos(a)
      if (i % 3 === 0) fir(b, X, h * 0.94, Z, 0.07 * h + 5.4)
      else clump(b, i % 2 ? pine : bush, X, h * 0.979, Z, w, w * 1.5)
    }
    for (let i = 0; i < 4; i++) {
      const a = TAU * rand(), w = 2.1 + rand() * 2.4
      clump(b, i % 2 ? pine : bush, x + r * (lean * 0.55 + 0.53 * sin(a)), h * 0.54, z + d * 0.53 * cos(a), w)
    }
  }
  for (let i = 0; i < 57; i++) {
    const x = rand() * 120 - 60, z = rand() * 62 - 32
    clump(b, i % 3 ? pine : bush, x, 0, z, 3 + rand() * 5)
  }
}

function shilin(b) {
  ground(b, leaf(0xa6b069), 49, 38)
  const stone = [grey(0x626568), grey(0xb6b8b2), grey(0x939698), grey(0xd3cfc5)]
  // Vertical pavement joints with water runnels, undercut flanks and divided tops.
  const rand = rng(1944)
  for (const [x, z, count, h, yaw] of [[-30, 7, 5, 22, 11], [-14, 19, 5, 29, -9], [3, 22, 5, 25, -24], [20, 14, 6, 32, -11],
    [32, 3, 4, 19, -7], [-22, -12, 5, 18, -6], [14, -9, 4, 22, 24]]) {
    b.at(x, 0, z, yaw, () => {
      for (let i = 0; i < count; i++) {
        const r = 2.2 + rand(), H = h * (0.52 + rand() * 0.62)
        outcrop(b, (i - (count - 1) / 2) * 3.9, 3.1 * sin(i * 4), r, 3.8 + 1.7 * rand(), H,
          [[0, 1.1], [0.12, 0.84, 2], [0.26, 0.74, 1], [0.33, 0.97, 2], [0.61, 0.91, 1], [0.82, 0.82, 2],
            [0.94, 0.57, 1], [1, 0.26, 3]], stone, { n: 16, square: 4, rough: 0.19, warp: 0.069, lean: 0.61 * cos(i + x), flute: 0.27, flat: true })
      }
    })
  }
  // A slender Ashima-like profile in front of the forest, with a projecting headdress.
  outcrop(b, -6, -12, 4.3, 3.5, 28, [[0, 1], [0.2, 0.85, 2], [0.48, 0.59, 1], [0.73, 0.57, 2], [0.8, 0.31, 1],
    [0.86, 0.45, 2, 0.5, 0.13], [0.92, 0.49, 1], [0.94, 0.73, 2, 0.53, -0.23], [1, 0.27, 3, 0.24, -0.43]],
  stone, { lean: 0.28, square: 3.4, n: 37, warp: 0.026, rough: 0.14, flat: true })
  for (let i = 0; i < 43; i++) {
    const x = (7 + rand() * 28) * (i % 2 ? -1 : 1), z = 34 * rand() - 23
    clump(b, i % 3 ? bush : turf, x, 0, z, 1.1 + rand() * 2.7)
  }
}

function sonDoong(b) {
  const roof = leaf(0x587754), wall = grey(0x937861), dark = grey(0x645950), calcite = grey(0xcaa477)
  ground(b, leaf(0x727d4d), 71, 65)
  // A collapsed doline open to the sky separates the forest floor from a vast barrel of limestone.
  b.at(0, 0, 21, 0, () => gallery(b, 45, 57, 64, roof, wall, (p, q, z) =>
    [p * (0.92 + 0.067 * sin(z * 0.3 - q * 9) + 0.067 * cos(15 * q - z * 0.13)),
      q ** 0.55 * (0.88 + 0.055 * sin(z * 0.17 + p * 13) + 0.036 * cos(22 * p))]))
  for (const [x, z, r, h] of [[-47, -19, 18, 54], [48, -18, 16, 65], [-38, -38, 17, 39], [40, -35, 19, 27]]) {
    outcrop(b, x, z, r, 17, h, [[0, 1, 1], [0.38, 0.87, 2], [0.54, 0.91, 1], [0.8, 0.8], [1, 0.62]],
      [roof, dark, wall], { n: 31, square: 3, flute: 0.24, flat: true })
  }
  // A striped calcite tower in the light beneath the skylight.
  outcrop(b, -13, -4, 13, 12, 36, [[0, 1], [0.16, 0.75], [0.39, 0.54, 1], [0.53, 0.43], [0.62, 0.57, 1],
    [0.71, 0.51], [0.89, 0.31, 1], [1, 0.19, 2]], [calcite, wall, turf], { flute: 0.31, n: 42, lean: 0.14 })
  const rand = rng(258)
  for (let i = 0; i < 65; i++) {
    const s = i % 3 ? -1 : 1, x = (16 + 27 * rand()) * s, z = rand() * 48 - 45, h = 6 + rand() * 12
    b.post(dark, x, 0, z, h * 0.048, h * 0.03, h * 0.85, 7)
    clump(b, [turf, pine, bush][i % 3], x, h * 0.89, z, h * 0.42)
  }
  for (let i = 0; i < 33; i++) {
    const x = (22 + rand() * 10) * (i % 2 ? 1 : -1), z = 36 * rand(), r = rand() * 3.4 + 0.9
    outcrop(b, x, z, r, r, 4 + rand() * 15, [[0, 1.4], [0.21, 0.83], [0.88, 0.31], [1, 0.11]], [calcite], { n: 11 })
  }
  b.skin(sea(0x398878), 5, 74, (u, t) => {
    const z = 105 * t - 52
    const y = t === 0 || t === 1 || u === 0 || u === 1 ? 0 : 0.24 + 0.04 * sin(z + u)
    return [5 + 6 * cos(z * 0.11) + (0.5 - u) * 7, y, z]
  })
}

function yehliu(b) {
  tide(b, 23, 17, 0x51828c)
  const ginger = [grey(0xe2b471), grey(0xc69154), grey(0xaf6b3f), grey(0x624536)]
  outcrop(b, 0, 0, 17, 12, 0.84, [[0, 1, 3], [0.72, 0.94, 1], [1, 0.82]], ginger, { n: 69, rough: 0.096, warp: 0.16 })
  // Queen's Head: narrow pedestal, chin and nose facing left, sweeping headdress behind.
  outcrop(b, -1.5, -3.1, 2.1, 1.65, 5.4, [[0, 1.12], [0.24, 0.92, 1], [0.36, 0.66], [0.52, 0.28, 1, 0.28, 0.07],
    [0.63, 0.22, 0, 0.24, -0.07], [0.68, 0.37, 1, 0.42, -0.23], [0.74, 0.43, 2, 0.54, -0.21], [0.77, 0.56, 1, 0.53, -0.19],
    [0.81, 0.61, 2, 0.54, 0.04], [0.86, 0.84, 3, 0.69, 0.17], [0.94, 0.73, 3, 0.67, 0.22], [1, 0.33, 3, 0.41, 0.31]],
  ginger, { n: 52, square: 2.3, warp: 0.018, rough: 0.068 })
  const rand = rng(215)
  for (const [x, z, w, h] of [[-10, 2, 3.4, 4.1], [-6, 6, 2.4, 3.8], [0, 5, 3.6, 4.9], [7, 4, 3, 4.1], [11, -1, 2.5, 3],
    [-9, -4, 1.7, 2.3], [6, -4, 2.5, 2.6], [3, -7, 1.7, 2.1]]) {
    outcrop(b, x, z, w, w * 0.85, h, [[0, 1.13], [0.44, 0.71, 1], [0.66, 0.49, 2], [0.77, 0.87, 3], [0.9, 0.81, 3], [1, 0.54, 2]],
      ginger, { n: 26, lean: rand() * 0.28, square: 2, warp: 0.057 })
    for (let i = 0; i < 12; i++) {
      const a = TAU * rand(), r = 0.5 * w * rand()
      b.ball(i % 2 ? ginger[2] : ginger[3], x + r * cos(a), h * 0.97, z + r * sin(a), w * 0.17, 7, 0.49)
    }
  }
  wash(b, 1, 0, 16, 12)
}

// ---- Australian outback and the Tasman Sea ----

function uluru(b) {
  ground(b, sand(0xcd7443), 94, 58)
  const arkose = red(0xe56836), dark = red(0xb54a2b), sun = red(0xf17a3b)
  // Long low, nearly vertical front face with runnels, rounded west shoulder, and an
  // asymmetric top. Each drainage groove widens into a separate alcove near the base.
  const ribs = [[-0.85, 0.045, 0.12], [-0.74, 0.014, 0.13], [-0.5, 0.075, 0.16], [-0.44, 0.024, 0.13],
    [-0.28, 0.019, 0.14], [-0.15, 0.045, 0.19], [-0.04, 0.017, 0.11], [0.19, 0.023, 0.14], [0.27, 0.019, 0.22],
    [0.42, 0.031, 0.24], [0.49, 0.013, 0.13], [0.58, 0.023, 0.19], [0.69, 0.041, 0.23], [0.76, 0.029, 0.11]]
  const n = 196, levels = [[0, 1, 1], [0.036, 0.981, 1], [0.105, 0.963, 0], [0.21, 0.959, 0], [0.29, 0.96, 0],
    [0.42, 0.94, 0], [0.56, 0.91, 0], [0.66, 0.87, 0], [0.75, 0.82, 0], [0.83, 0.75, 0], [0.89, 0.66, 2],
    [0.935, 0.56, 2], [0.966, 0.47, 2], [0.982, 0.37, 2], [0.992, 0.24, 2], [1, 0.1, 2]]
  const rows = levels.map(([t, w]) => list(n, (_, u) => {
    const a = u * TAU, p = power(sin(a), 0.82), q = power(cos(a), 0.6)
    const X = p * (1 - 0.33 * t ** 3 - 0.57 * t ** 17) - 0.093 * t
    let cut = 0
    for (const [x, width, depth] of ribs) {
      const gap = X - x + 0.012 * sin(t * 4 + x * 21)
      cut += depth * bell(gap / width) * (1 - t) ** 0.64 + 0.095 * bell(gap / (width * 1.7)) * bell((t - 0.17) / 0.12)
    }
    const Z = q * w * (1 + 0.083 * cos(a * 3) + 0.043 * sin(a * 5) - cut - 0.029 * sin(a * 29 + t * 5))
    const h = 26 * (1 - 0.39 * X ** 2 + 0.065 * sin(7 * X) + 0.019 * cos(24 * X) - 0.17 * max(0, X) ** 3)
    return [84 * X, h * t, 37 * Z]
  }))
  courses(b, rows, levels.map(([, , i]) => [arkose, dark, sun][i]))
  fan(b, sun, rows.at(-1), [-7.8, 25.7, 0])
  const rand = rng(942)
  for (let i = 0; i < 65; i++) {
    const a = rand() * TAU
    clump(b, [bush, turf, leaf(0xa19742)][i % 3], (80 + 10 * rand()) * sin(a), 0, (42 + 7 * rand()) * cos(a), 0.47 + rand() * 1.45)
  }
  scree(b, 753, [arkose, dark], 39, -35, 18, 5, 1.49, 28)
}

function waveRock(b) {
  const tints = [grey(0xe3ad7d), grey(0x9a694b), grey(0x7d6258), grey(0xca845b), grey(0x614f49), grey(0xc3a080)]
  ground(b, sand(0xe3b883), 66, 32)
  // Mineral streaks run vertically over the long, undercut face and curl up under its lip.
  const profile = [[-16, 0], [-13, 0.53], [-10, 1], [-7.7, 1.7], [-6, 2.8], [-5.1, 4], [-4.7, 5.4], [-4.8, 6.7],
    [-5.4, 8.3], [-6.6, 9.9], [-8.1, 11.6], [-9.6, 13], [-10, 14.5], [-9.6, 15.1], [-6, 15.8], [2, 16.2], [11, 14.4], [19, 9], [25, 0]]
  const rows = list(164, (i, t) => {
    const x = t * 114 - 57, taper = 0.69 + 0.27 * sin(t * PI) + 0.06 * cos(0.13 * x)
    return profile.map(([z, y], j) => {
      const bend = 0.57 * sin(0.49 * x + 0.21 * y) + 2.9 * cos(x * 0.069) + 0.31 * sin(x * 1.7 + 0.13 * y)
      return [x + sin(0.29 * y) * 0.8, y * taper, z + bend * (j > 15 ? 0.35 : 1)]
    })
  })
  const stripe = [0, 0, 1, 2, 2, 3, 5, 0, 0, 3, 2, 4, 2, 5, 3, 3, 0, 5, 1, 2, 4, 4, 1, 3, 5, 0, 0]
  // Rows run from the front to the back, and the next row is to the right: +z × +x = +y.
  courses(b, rows, rows.map((_, i) => tints[stripe[(i + Math.floor(2 * sin(i * 0.16)) + stripe.length) % stripe.length]]), false)
  for (const end of [0, rows.length - 1]) {
    const row = rows[end], faces = THREE.ShapeUtils.triangulateShape(row.map(([, y, z]) => new THREE.Vector2(y, z)), [])
    triangles(b, tints[1], faces.flatMap(([i, j, k]) => end ? [row[i], row[j], row[k]] : [row[i], row[k], row[j]]))
  }
  for (const [x, z, w, h] of [[-54, 4, 9, 11.5], [-49, 9, 9.5, 12], [51, 10, 12, 12], [38, 17, 15, 9]]) {
    block(b, tints[5], x, 0, z, w, 10, h, x, { n: 28 })
  }
  scree(b, 171, tints, -45, -14, 14, 7, 1.6, 29)
}

function apostles(b) {
  tide(b, 94, 58, 0x327e90)
  const beds = [grey(0x88624c), grey(0xc28652), grey(0xf6c48c), grey(0xe2a266), grey(0xffe6bd), leaf(0x909047)]
  // A receding line of sea stacks; distinct notch depths, fractured caps and collapsed stumps.
  const towers = [[-65, 16, 12, 9, 30, 0.68, 0.13], [-48, 23, 8, 7, 19, 0.41, -0.31], [-37, 8, 11, 8, 37, 0.55, -0.22],
    [-13, -2, 9, 9, 39, 0.31, 0.07], [0, 3, 7, 6, 23, 0.3, -0.14], [22, -9, 12, 9, 44, 0.68, 0.18],
    [48, -17, 10, 8, 32, 0.38, -0.12], [62, -14, 6.5, 5, 9, 0.75, 0.08]]
  for (const [x, z, w, d, h, k, lean] of towers) {
    const profile = [[0, 1.01, 0], [0.08, 0.81, 0], [0.15, 0.73, 1], [0.21, 0.89, 3], [0.28, 0.89, 4], [0.3, 0.91, 2],
      [0.4, 0.85, 1], [0.44, 0.84, 3], [0.61, 0.8, 2], [0.65, 0.74, 1], [0.72, 0.75, 3], [0.84, k + 0.07, 2],
      [0.93, k, 4], [0.98, 0.94 * k, 1], [1, 0.86 * k, k > 0.5 ? 5 : 2]]
    outcrop(b, x, z, w, d, h, profile, beds, { n: 28, lean, angle: -22, rough: 0.13, square: 3.6, flute: 0.074, warp: 0.025, flat: true })
    wash(b, x, z, w * 1.1, d * 1.14)
  }
  scree(b, 164, beds.slice(0, 4), 9, -15, 7, 6, 3.1, 24)
  scree(b, 698, beds.slice(0, 4), -44, 1, 7, 6, 4.2, 27)
}

function pinnacles(b) {
  const calcrete = [grey(0xe8c083), grey(0xd0a367), grey(0xffdda1), grey(0xac875b)]
  ground(b, sand(0xffc965), 29, 23)
  const rand = rng(503)
  // Fossil dune limestone: low rounded, pitted cones mixed with broken upright blades.
  const spires = [[-12, -6, 2.8, 5.1], [-5, -2, 1.7, 6.1], [4, -6, 1.5, 4.8], [10, -5, 2.3, 5.4], [16, 0, 2.2, 6.9],
    [-16, 4, 2.9, 6.4], [-7, 7, 2.4, 5.9], [2, 9, 2, 5.2], [10, 8, 1.9, 6.5]]
  for (let i = 0; i < 51; i++) {
    const a = TAU * rand(), r = 0.56 + rand() * 0.36, w = 0.54 + 1.17 * rand()
    spires.push([26 * r * sin(a), 21 * r * cos(a), w, 1.06 + w * rand() * 2.7])
  }
  spires.forEach(([x, z, r, h], i) => {
    const cap = 0.055 + rand() ** 2 * 0.55
    outcrop(b, x, z, r, r * (0.32 + rand() * 0.61), h, [[0, 1.18], [0.21, 0.82, 1], [0.41, 0.76],
      [0.63, 0.55, 2], [0.72, 0.61, 1], [0.87, 0.49], [1, cap, 3]], calcrete,
    { angle: 52 * rand() - 26, n: 12, lean: 0.49 * cos(i * 2), flat: true, rough: 0.24, warp: 0.089, square: 3.4 })
  })
  scree(b, 55, calcrete, -1, -8, 9, 4, 0.67, 25)
}

function punakaiki(b) {
  tide(b, 47, 35, 0x377a7f)
  const limestone = [grey(0x474a48), grey(0x8c8272), grey(0xb4a68f), grey(0xd7c9b3)]
  // Thin ledges of weathered stylobedding. Stagger the towers to leave a blowhole in plan.
  const towers = [[-24, 6, 12, 11, 19], [-9, 15, 11, 8, 23], [6, 14, 10, 9, 21], [20, 7, 11, 9, 18],
    [17, -7, 8, 10, 15], [-14, -8, 10, 9, 12], [-2, -12, 7, 6, 9], [27, -10, 5, 6, 8]]
  for (const [x, z, w, d, h] of towers) {
    const levels = [[0, 1, 0]], count = Math.floor(h * 0.74)
    for (let k = 0; k < count; k++) {
      const u = k / count, r = 0.9 - u * 0.1 + 0.044 * cos(2 * k + z) + 0.071 * sin(7 * u)
      levels.push([(k + 0.22) / count, r - 0.061, 0], [(k + 0.35) / count, r + 0.021, 1],
        [(k + 0.86) / count, r, k % 4 ? 2 : 3], [(k + 1) / count, r - 0.049, 0])
    }
    levels.at(-1)[2] = 2
    outcrop(b, x, z, w, d, h, levels, limestone, { n: 17, warp: 0.049, rough: 0.12, square: 3.8, angle: x * 3, lean: 0.11 })
    wash(b, x, z, w, d)
  }
  const rand = rng(517)
  for (const [x, z, w, , h] of towers.slice(0, 4)) {
    for (let i = 0; i < 7; i++) clump(b, i % 2 ? turf : bush, x + (rand() - 0.4) * w, h - 0.38, z + 6 * rand() - 3, 2 + 1.8 * rand())
  }
}

// Approximate masses of the modelled sections, in kg. Each collision column is
// [x, z, width, depth, top]. Only solid ground enters the walking mask; roofs span free space.
function site(name, tags, where, at, turn, width, depth, mass, sculpt, columns) {
  return {
    name, tags, where, at, turn, clear: [[0, 0, width, depth]], mass,
    build(b) {
      sculpt(b)
      b.blocks(...columns.map(([x, z, w, d]) => [x, z, w, d]))
    },
    contacts: columns.map(([x, z, w, d, h]) => [x, z, w, d, 0, h]),
  }
}

const usa = ['usa', 'united states'], england = ['united kingdom', 'england', 'uk']

export const rocks = {
  'grand-canyon': site('Grand Canyon', ['arizona', 'colorado river', 'south rim', 'national park', 'gorge', 'strata', 'mesas'],
    usa, [36.1, -112.1], 180, 198, 138, 990000000, grandCanyon, [
      [-70, 32, 36, 45, 37], [-37, 37, 31, 39, 43], [-3, 37, 38, 39, 45], [34, 37, 36, 39, 44], [70, 34, 35, 44, 43],
      [-60, 9, 23, 24, 42], [-19, 13, 26, 24, 49], [11, 6, 18, 19, 33], [42, 12, 30, 28, 42], [67, 1, 21, 17, 26],
      [-64, -48, 41, 15, 17], [-31, -51, 24, 12, 10], [62, -47, 42, 14, 17],
    ]),
  'horseshoe-bend': site('Horseshoe Bend', ['page', 'arizona', 'glen canyon', 'colorado river', 'meander', 'sandstone'],
    usa, [36.88, -111.51], 90, 178, 152, 720000000, horseshoe, [
      [0, -58, 46, 15, 4], [-35, -50, 22, 12, 10], [35, -50, 22, 12, 10], [-55, -38, 16, 15, 18], [55, -38, 16, 15, 18],
      [-68, -21, 15, 18, 28], [68, -21, 15, 18, 28], [-72, 0, 17, 24, 29], [72, 0, 17, 24, 29],
      [-67, 22, 14, 20, 28], [67, 22, 14, 20, 28], [-53, 38, 16, 17, 28], [53, 38, 16, 17, 28],
      [-37, 50, 14, 11, 27], [37, 50, 14, 11, 27], [0, 0, 37, 36, 31], [0, 33, 17, 36, 26], [0, 0, 53, 29, 13],
    ]),
  'antelope-canyon': site('Antelope Canyon', ['upper antelope canyon', 'page', 'arizona', 'slot canyon', 'navajo sandstone', 'desert'],
    usa, [36.86, -111.37], 340, 54, 62, 52000000, antelope, [
      [-15, -19, 10, 7, 16], [15, -19, 10, 7, 16], [-15, -10, 11, 11, 16], [13, -10, 15, 11, 16],
      [-13, 0, 15, 9, 17], [14, 0, 12, 9, 17], [-14, 10, 12, 11, 16], [13, 10, 15, 11, 16],
      [-14, 19, 12, 7, 15], [14, 19, 12, 7, 15],
    ]),
  'the-wave': site('The Wave', ['coyote buttes', 'vermilion cliffs', 'arizona', 'sandstone', 'cross bedding', 'paria canyon'],
    usa, [36.996, -112.006], 335, 84, 74, 47000000, theWave, [
      [-19, -10, 17, 20, 8], [16, -10, 21, 20, 9], [-19, 10, 17, 20, 10], [19, 10, 17, 20, 11],
      [-21, 23, 18, 10, 13], [-6, 23, 12, 9, 7], [11, 23, 19, 10, 16], [24, 23, 10, 10, 10],
    ]),
  'monument-valley': site('Monument Valley', ['navajo tribal park', 'the mittens', 'merrick butte', 'arizona', 'utah', 'mesas', 'red desert'],
    usa, [36.99, -110.1], 245, 198, 120, 235000000, monumentValley, [
      [-55, -3, 46, 29, 10], [-55, -3, 22, 16, 49], [-34, -3, 6, 8, 41], [-40, -3, 12, 14, 17],
      [5, 19, 41, 29, 9], [5, 19, 20, 15, 43], [-13, 19, 6, 7, 38], [-9, 19, 11, 13, 15],
      [57, -1, 51, 29, 8], [57, -1, 26, 16, 36],
    ]),
  'delicate-arch': site('Delicate Arch', ['arches national park', 'utah', 'moab', 'sandstone', 'rock arch', 'desert'],
    usa, [38.744, -109.5], 315, 56, 35, 2900000, delicateArch, [
      [-7.6, 0, 3.7, 4.7, 14], [-10, 0, 8, 7, 2], [7.6, 0, 3.6, 5.9, 13], [10, 0, 9, 8, 3.6], [14, 1, 5, 6, 2.4],
    ]),
  'bryce-canyon': site('Bryce Canyon', ['utah', 'bryce amphitheater', 'hoodoos', 'thors hammer', 'national park', 'orange spires'],
    usa, [37.62, -112.16], 270, 146, 92, 175000000, bryce, [
      [-47, 17, 19, 14, 29], [-29, 11, 22, 15, 30], [-9, 23, 16, 14, 32], [10, 24, 21, 14, 34], [27, 21, 11, 11, 31],
      [33, 12, 18, 14, 27], [46, 4, 17, 14, 24], [-40, -13, 18, 12, 17], [-26, -8, 16, 12, 16],
      [11, -6, 16, 12, 15], [25, -13, 16, 12, 14], [-6, -21, 5, 5, 31], [-6, -21, 13, 11, 7],
    ]),
  'devils-tower': site('Devils Tower', ['wyoming', 'bear lodge', 'national monument', 'igneous columns', 'monolith', 'butte'],
    usa, [44.59, -104.715], 180, 158, 130, 585000000, devilsTower, [
      [0, 0, 38, 31, 74], [0, 0, 46, 38, 48], [0, 0, 62, 49, 21], [0, 0, 82, 38, 9], [0, 0, 49, 68, 8],
    ]),
  'fortaleza-canyon': site('Fortaleza Canyon', ['cânion fortaleza', 'serra geral', 'cambara do sul', 'rio grande do sul', 'basalt gorge', 'grasslands'],
    ['brazil'], [-29.05, -49.96], 110, 194, 147, 1080000000, fortaleza, [
      [-39, -38, 37, 18, 27], [53, -38, 32, 18, 38], [-50, -19, 36, 20, 35], [38, -19, 38, 20, 49],
      [-43, 0, 36, 18, 38], [44, 0, 34, 18, 55], [-35, 19, 38, 20, 42], [52, 19, 34, 20, 59],
      [-42, 38, 36, 18, 39], [44, 38, 33, 18, 54],
    ]),
  'atacama-desert': site('Atacama Desert – Valle de la Luna', ['san pedro de atacama', 'moon valley', 'atacama', 'andes', 'salt', 'dune', 'tres marias'],
    ['chile'], [-22.93, -68.29], 205, 194, 136, 298000000, atacama, [
      [-55, 10, 20, 32, 19], [-34, 21, 22, 32, 23], [-10, 28, 26, 33, 25], [15, 27, 24, 32, 27],
      [38, 19, 22, 31, 23], [56, 7, 16, 31, 18], [-23, -23, 25, 16, 9], [1, -20, 26, 32, 17], [24, -16, 19, 16, 9],
      [-49, -32, 5, 5, 5], [-44, -30, 4, 5, 9], [-39, -32, 5, 4, 7],
    ]),
  'ischigualasto': site('Ischigualasto – Valley of the Moon', ['el hongo', 'san juan', 'valle de la luna', 'mushroom rock', 'badlands', 'concretions'],
    ['argentina'], [-30.15, -67.84], 230, 64, 51, 7600000, ischigualasto, [
      [-2, -3, 4, 3.6, 8.1], [-2, -3, 7.5, 6, 1.5], [-18, 6, 9, 7, 6], [-10, 11, 10, 7, 5], [0, 14, 14, 9, 5],
      [11, 11, 11, 8, 7], [19, 4, 8, 5, 5],
    ]),

  'giants-causeway': site('Giant’s Causeway', ['giants causeway', 'antrim', 'bushmills', 'basalt columns', 'hexagons', 'coast'],
    ['united kingdom', 'northern ireland', 'uk'], [55.24, -6.51], 340, 61, 54, 2050000, causeway, [
      [-4, -10, 8, 6, 1], [-3, -5, 13, 5, 2.5], [0, 0, 14, 6, 3], [3, 5, 14, 5, 3.5], [2, 8, 7, 5, 5], [2, 11, 10, 5, 2],
    ]),
  'haytor-rocks': site('Haytor Rocks', ['hay tor', 'dartmoor', 'devon', 'granite tor', 'moorland', 'boulders'],
    england, [50.58, -3.755], 125, 85, 61, 12500000, haytor, [
      [-14, 0, 8, 9, 11], [-7, 0, 8, 11, 15], [0, 1, 7, 10, 14], [6, 2, 6, 6, 7], [13, 1, 8, 9, 10], [18, 2, 5, 6, 7], [0, 0, 43, 20, 2],
    ]),
  'durdle-door': site('Durdle Door', ['dorset', 'jurassic coast', 'lulworth', 'limestone', 'sea arch', 'english channel'],
    england, [50.62, -2.276], 85, 140, 84, 47000000, durdleDoor, [
      [-41, 0, 14, 16, 30], [-27, 1, 15, 14, 27], [-16, 1, 7, 13, 19], [23, -1, 7, 12, 16], [30, -2, 9, 11, 10], [38, -2, 8, 11, 4],
    ]),
  'etretat-arch': site('Étretat – Porte d’Aval and the Needle', ['etretat', 'normandy', 'aiguille', 'chalk cliffs', 'sea arch', 'sea stack'],
    ['france'], [49.705, 0.195], 35, 191, 102, 295000000, etretat, [
      [-53, 5, 28, 31, 61], [-31, 5, 21, 30, 58], [-17, 6, 9, 24, 42], [24, 0, 10, 11, 23], [49, -10, 12, 10, 43], [49, -10, 17, 13, 17],
    ]),
  'verdon-gorge': site('Verdon Gorge', ['gorges du verdon', 'provence', 'turquoise river', 'limestone canyon', 'alpes de haute provence'],
    ['france'], [43.76, 6.34], 255, 183, 153, 1240000000, verdon, [
      [-32, -52, 35, 14, 38], [47, -52, 32, 14, 48], [-46, -37, 32, 16, 43], [39, -37, 30, 16, 38],
      [-52, -22, 33, 14, 48], [28, -22, 30, 14, 37], [-49, -7, 32, 16, 45], [36, -7, 31, 16, 43],
      [-37, 8, 32, 14, 42], [49, 8, 32, 14, 55], [-31, 22, 32, 14, 38], [52, 22, 33, 14, 59],
      [-37, 37, 29, 16, 48], [44, 37, 30, 16, 53], [-45, 52, 32, 14, 55], [31, 52, 32, 14, 43],
    ]),
  'postojna-cave': site('Postojna Cave', ['postojnska jama', 'karst', 'brilliant', 'stalactites', 'stalagmites', 'limestone cavern'],
    ['slovenia'], [45.78, 14.2], 180, 65, 57, 35600000, postojna, [
      [-20, 0, 5.3, 32, 13], [20, 0, 5.3, 32, 13], [-5, -7, 4, 3.6, 7], [-9, -5.5, 4.5, 4, 10],
      [8, -3, 5, 4, 8], [11, 8, 4, 4, 10], [-6, 10, 3, 3, 5], [6, 13, 3, 3, 4],
    ]),

  'sahara-dunes': site('Sahara Desert – Erg Chebbi', ['sahara', 'merzouga', 'erg chebbi', 'sand dunes', 'barchan', 'desert'],
    ['morocco'], [31.15, -3.98], 270, 198, 180, 424000000, sahara, [
      [-55, 42, 23, 27, 16], [-31, 34, 28, 40, 23], [-5, 2, 26, 40, 21], [23, 4, 32, 38, 26], [48, 10, 23, 30, 17],
      [-44, -30, 38, 20, 11], [20, -32, 41, 24, 15], [60, 10, 17, 35, 10], [-39, 38, 42, 23, 12], [25, 45, 37, 17, 9],
    ]),
  'deadvlei': site('Deadvlei', ['sossusvlei', 'namib desert', 'namib naukluft', 'red dunes', 'clay pan', 'camel thorn trees'],
    ['namibia'], [-24.76, 15.29], 305, 193, 157, 332000000, deadvlei, [
      [-50, 25, 26, 22, 12], [-23, 24, 28, 39, 33], [5, 27, 30, 42, 31], [31, 36, 28, 38, 26], [55, 43, 19, 20, 12],
      [-59, -1, 13, 50, 6], [59, -1, 29, 49, 16], [-29, -26, 1.4, 1.4, 7], [-15, -20, 0.8, 0.8, 4], [-9, -38, 1.5, 1.5, 8],
      [10, -27, 1.2, 1.2, 6], [22, -35, 1, 1, 5], [34, -22, 1.6, 1.6, 8], [7, -13, 0.6, 0.6, 3], [-37, -37, 0.6, 0.6, 3],
    ]),
  'white-desert': site('White Desert – Chicken and Mushroom', ['farafra', 'sahara', 'white desert national park', 'chalk formations', 'mushroom rock'],
    ['egypt'], [27.27, 28.1], 195, 79, 63, 8500000, whiteDesert, [
      [8, 0, 3.8, 3.2, 10], [8, 0, 9, 7, 1.7], [-8, -1, 7, 5, 8], [-5, -1, 3, 3, 9], [-23, 9, 13, 9, 3],
      [-8, 17, 18, 12, 4], [9, 18, 15, 11, 3], [21, 4, 12, 8, 4], [19, -10, 9, 6, 2],
    ]),
  'tsingy-de-bemaraha': site('Tsingy de Bemaraha', ['madagascar', 'grand tsingy', 'stone forest', 'limestone needles', 'karst', 'pinnacles'],
    ['madagascar'], [-18.91, 44.78], 240, 99, 78, 105000000, tsingy, [
      [-28, 10, 10, 20, 21], [-17, 8, 11, 20, 28], [-24, -16, 11, 18, 14], [-10, -15, 10, 18, 13], [6, 9, 10, 19, 22],
      [16, 12, 10, 20, 33], [27, 7, 10, 20, 20], [14, -14, 11, 17, 18], [27, -16, 11, 16, 13],
    ]),
  'matobo-balancing-rocks': site('Matobo Balancing Rocks', ['matopos', 'matobo hills', 'mother and child', 'granite boulders', 'balancing rocks'],
    ['zimbabwe'], [-20.54, 28.51], 210, 85, 57, 31400000, matobo, [
      [-7, 0, 25, 17, 4], [-8, 1, 10, 9, 23], [-4, 0, 5, 5, 27], [12, 2, 18, 15, 5], [14, 3, 11, 9, 17],
      [21, 0, 10, 9, 8], [-22, 4, 11, 10, 9],
    ]),
  'aloba-arch': site('Aloba Arch', ['ennedi plateau', 'sahara', 'natural arch', 'sandstone', 'rock bridge', 'desert'],
    ['chad'], [16.87, 21.76], 235, 187, 120, 330000000, aloba, [
      [-56, 1, 24, 30, 51], [-38, 1, 18, 29, 58], [-29, 0, 8, 23, 41], [-46, -13, 15, 16, 46], [-32, -14, 10, 11, 27],
      [29, 1, 10, 24, 44], [40, 0, 14, 28, 32], [52, 1, 14, 24, 23], [61, 6, 14, 15, 17],
    ]),

  'wadi-rum': site('Wadi Rum – Umm Fruth Rock Bridge', ['wadi rum', 'valley of the moon', 'um frouth', 'red desert', 'sandstone arch'],
    ['jordan'], [29.49, 35.46], 240, 143, 96, 142000000, wadiRum, [
      [-42, 15, 21, 22, 23], [-29, 19, 20, 22, 30], [-17, 23, 15, 19, 28], [6, 24, 18, 18, 21], [22, 21, 19, 20, 30],
      [35, 18, 17, 20, 25], [42, 11, 14, 19, 18], [-26, -9, 16, 13, 10], [-15, -9, 12, 12, 15], [15, -9, 10, 10, 15], [24, -9, 11, 11, 6],
    ]),
  'cappadocia-fairy-chimneys': site('Cappadocia Fairy Chimneys', ['cappadocia', 'pasabag', 'paşabağ', 'goreme', 'monks valley', 'hoodoos', 'tuff'],
    ['turkey', 'türkiye'], [38.68, 34.85], 170, 110, 85, 114000000, cappadocia, [
      [-29, 8, 23, 17, 12], [-29, 8, 13, 11, 23], [-12, 17, 22, 16, 10], [-12, 17, 13, 11, 20], [7, 16, 18, 14, 8],
      [7, 16, 11, 10, 15], [26, 9, 20, 15, 12], [26, 9, 13, 10, 22], [-14, -9, 18, 14, 9], [-14, -9, 12, 10, 17],
      [16, -12, 15, 12, 6], [16, -12, 8, 9, 12],
    ]),
  'hampi-boulders': site('Hampi Boulders', ['hampi', 'karnataka', 'tungabhadra', 'granite tors', 'balancing rocks', 'boulder field'],
    ['india'], [15.34, 76.46], 160, 122, 85, 168000000, hampi, [
      [-36, 9, 18, 15, 16], [-24, 9, 13, 11, 32], [-16, 8, 14, 15, 16], [-9, 7, 10, 10, 12], [4, 16, 17, 15, 16],
      [9, 13, 10, 10, 30], [15, 11, 12, 15, 21], [25, 12, 16, 14, 9], [33, 11, 11, 11, 23], [40, 4, 11, 10, 11],
      [-25, -10, 18, 9, 8], [-18, -9, 12, 7, 15], [-9, -8, 8, 10, 12], [21, -8, 17, 11, 6], [24, -9, 8, 8, 12],
    ]),
  'zhangjiajie-pillars': site('Zhangjiajie Sandstone Pillars', ['zhangjiajie', 'wulingyuan', 'hunan', 'yuanjiajie', 'forest park', 'quartz sandstone towers'],
    ['china'], [29.35, 110.44], 185, 183, 124, 850000000, zhangjiajie, [
      [-60, 17, 17, 19, 46], [-46, 27, 17, 16, 69], [-26, 26, 22, 17, 77], [-2, 31, 19, 18, 53], [21, 28, 18, 17, 72],
      [36, 23, 14, 14, 80], [52, 18, 18, 17, 64], [65, 8, 12, 14, 38], [-48, -9, 17, 16, 46], [-33, -6, 11, 13, 61],
      [-8, -8, 15, 14, 94], [5, -3, 9, 10, 51], [29, -4, 15, 13, 63], [42, -8, 10, 10, 43], [17, -27, 12, 10, 28], [-20, -27, 12, 12, 23],
    ]),
  'shilin-stone-forest': site('Shilin Stone Forest', ['yunnan', 'kunming', 'shilin', 'ashima', 'limestone', 'karst', 'rock pinnacles'],
    ['china'], [24.82, 103.33], 145, 110, 85, 54000000, shilin, [
      [-30, 7, 18, 8, 15], [-14, 19, 18, 9, 21], [3, 22, 18, 9, 18], [20, 14, 22, 9, 22], [32, 3, 14, 8, 14],
      [-22, -12, 18, 8, 13], [14, -9, 14, 8, 16], [-6, -12, 5, 4, 26],
    ]),
  'son-doong-cave': site('Sơn Đoòng Cave', ['son doong', 'hang son doong', 'phong nha ke bang', 'doline', 'cavern', 'limestone', 'jungle'],
    ['vietnam'], [17.46, 106.29], 215, 160, 145, 963000000, sonDoong, [
      [-52, 21, 14, 62, 45], [52, 21, 14, 62, 45], [-47, -19, 25, 23, 43], [48, -18, 22, 24, 52], [-38, -38, 23, 21, 30],
      [40, -35, 25, 23, 21], [-13, -4, 17, 15, 10], [-13, -4, 10, 9, 31], [-27, 19, 9, 28, 6], [27, 19, 9, 28, 6],
    ]),
  'yehliu-queens-head': site('Yehliu – Queen’s Head', ['yehliu geopark', 'new taipei', 'queens head', 'mushroom rocks', 'honeycomb weathering'],
    ['taiwan'], [25.21, 121.69], 225, 52, 40, 1330000, yehliu, [
      [-1.5, -3.1, 1.3, 1.1, 5], [-10, 2, 4.8, 3.9, 3.4], [-6, 6, 3.2, 3, 3], [0, 5, 4.6, 4.3, 4], [7, 4, 4, 3.4, 3.5],
      [11, -1, 3, 2.8, 2.4], [-9, -4, 2.4, 2.1, 2], [6, -4, 3.4, 3, 2.3], [3, -7, 2.2, 2, 1.8],
    ]),

  'uluru': site('Uluru', ['uluṟu', 'ayers rock', 'northern territory', 'red centre', 'outback', 'sandstone monolith'],
    ['australia'], [-25.345, 131.036], 275, 199, 130, 437000000, uluru, [
      [-70, 0, 19, 29, 11], [-52, 0, 20, 47, 16], [-34, 0, 18, 56, 20], [-15, 0, 21, 57, 21], [6, 0, 22, 60, 23],
      [27, 0, 21, 56, 20], [46, 0, 18, 50, 15], [62, 0, 14, 38, 12], [74, 0, 10, 24, 7],
    ]),
  'wave-rock': site('Wave Rock', ['hyden', 'western australia', 'katter kich', 'granite', 'curved cliff', 'outback'],
    ['australia'], [-32.44, 118.9], 350, 147, 74, 81600000, waveRock, [
      [-48, 8, 20, 21, 10], [-27, 9, 23, 22, 12], [-7, 10, 19, 19, 14], [12, 10, 20, 20, 14], [32, 9, 21, 22, 12], [49, 9, 17, 22, 10],
    ]),
  'twelve-apostles': site('Twelve Apostles', ['great ocean road', 'victoria', 'port campbell', 'limestone', 'sea stacks', 'southern ocean'],
    ['australia'], [-38.665, 143.105], 125, 199, 127, 91600000, apostles, [
      [-65, 16, 16, 12, 26], [-48, 23, 10, 9, 15], [-37, 8, 14, 11, 32], [-13, -2, 11, 12, 34], [0, 3, 9, 8, 18],
      [22, -9, 16, 12, 41], [48, -17, 13, 10, 28], [62, -14, 9, 7, 7],
    ]),
  'pinnacles-desert': site('The Pinnacles Desert', ['nambung national park', 'cervantes', 'western australia', 'limestone pillars', 'yellow sand'],
    ['australia'], [-30.61, 115.16], 220, 66, 54, 1400000, pinnacles, [
      [-12, -6, 3.1, 2.2, 4], [-5, -2, 2.1, 1.5, 5], [4, -6, 1.8, 1.4, 4], [10, -5, 2.6, 1.8, 4], [16, 0, 2.5, 1.9, 6],
      [-16, 4, 3.1, 2.3, 5], [-7, 7, 2.8, 1.8, 5], [2, 9, 2.4, 1.6, 4], [10, 8, 2.3, 1.5, 5],
    ]),
  'punakaiki-pancake-rocks': site('Punakaiki Pancake Rocks', ['paparoa national park', 'punakaiki', 'west coast', 'blowholes', 'limestone', 'sea stacks'],
    ['new zealand'], [-42.115, 171.33], 270, 104, 79, 65500000, punakaiki, [
      [-24, 6, 17, 15, 17], [-9, 15, 15, 11, 21], [6, 14, 14, 12, 19], [20, 7, 15, 12, 16],
      [17, -7, 11, 14, 13], [-14, -8, 14, 12, 11], [-2, -12, 10, 8, 8], [27, -10, 7, 8, 7],
    ]),
}
