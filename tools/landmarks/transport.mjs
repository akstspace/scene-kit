// Metres, facing -Z. The origin of each airport is in the terminal; the apron
// is on the front and the passenger drop-off runs along the back.
import { TAU } from './build.mjs'
import { antenna, gallery, mix, row, series, sides, walls } from './architecture.mjs'

const paint = c => ['enamel', c], pane = c => ['glass', c], matte = c => ['plain', c]
const white = paint(0xfafaf5), pearl = paint(0xdce3e5), silver = paint(0xb9c7cd), steel = ['metal', 0x899aa4]
const charcoal = paint(0x384652), rubber = ['dark', 0x181e24], black = ['dark', 0x0d1520], navy = paint(0x112646)
const blue = pane(0x54869c), ice = pane(0x86bace), tint = pane(0x234156), gold = paint(0xffbf22), red = paint(0xdc3a32)
const lamp = matte(0xfff8d6), orange = paint(0xff7629), cement = ['concrete', 0xd5d4cb], apron = ['apron', 0xacafb1]
const mirror = (b, f) => sides.forEach(s => b.at(0, 0, 0, 0, () => f(s), [s, 1, 1]))
const line = (b, s, x, z, w, d) => b.skin(s, 1, 1, (u, v) => [x + w * (u - .5), s === gold ? .045 : .039, z + d * (.5 - v)])

// Stroke lettering on a 4 by 6 grid. X decreases to the reader's right.
const glyph = {
  A: '002640 1232', B: '00063645443303 3342413000', C: '4536160501103041', D: '00062645413000',
  E: '46060040 0333', F: '000646 0333', G: '45361605011030414323', H: '0006 0343 4046', I: '162636 2620 1030',
  J: '0110304146 2646', K: '0006 0346 1340', L: '060040', M: '0006234640', N: '00064046', O: '103041453616050110',
  P: '00063645443303', R: '00063645443303 2340', S: '453616050413334241301001', T: '0646 2620', U: '060110304146',
  X: '0046 0640', Y: '062346 2320', '0': '103041453616050110', '1': '052620 1030', '2': '0516364544330040',
  '3': '06163645443313 3342413000', '4': '30360343', '5': '460603334241301000', '6': '46360501103041423303',
  '7': '064620', '8': '13334241301001021304051636454433', '9': '43130405163645413010',
}
function label(b, text, x, y, z, h, s = lamp) {
  const u = h / 6
  row(text.length, -h, (dx, i) => {
    if (text[i] === '.') return b.box(s, x + dx, y, z, u, u, u / 2)
    for (const path of glyph[text[i]].split(' ')) {
      const p = j => [x + dx + (2 - Number(path[j])) * u, y + Number(path[j + 1]) * u, z]
      for (let j = 2; j < path.length; j += 2) b.beam(s, p(j - 2), p(j), u * .88, u * .43)
    }
  })
}

// ---- Filling station --------------------------------------------------------
const flame = paint(0xe44329), petrol = paint(0x00766d), lcd = matte(0xb3ded0)
function dispenser(b, simple = false) {
  b.box(charcoal, 0, 0, 0, 1.08, .12, .62).taper(steel, 0, .12, 0, 1.06, .6, .96, .5, .15)
  b.box(white, 0, .26, 0, .96, .89, .5).box(flame, 0, .29, 0, .97, .44, .51)
  b.box(gold, 0, .73, 0, .97, .05, .51).box(charcoal, 0, 1.1, 0, 1, .77, .57)
  b.taper(white, 0, 1.86, 0, 1.04, .59, 1.17, .72, .12).box(flame, 0, 1.98, 0, 1.17, .2, .72)
  b.box(gold, 0, 2.18, 0, 1.18, .04, .73)
  b.ring(2, () => {
    b.box(black, 0, 1.41, -.292, .81, .39, .03).box(lcd, 0, 1.45, -.31, .75, .31, .018)
    b.box(steel, .26, 1.19, -.29, .25, .16, .036).box(black, .26, 1.26, -.31, .2, .035, .02)
    if (simple) {
      b.box(charcoal, -.13, 1.6, -.327, .38, .08, .02).box(charcoal, -.18, 1.49, -.327, .28, .055, .02)
    } else {
      label(b, '0.00', -.13, 1.61, -.326, .108, black)
      label(b, '0.0', -.19, 1.48, -.326, .08, black)
      label(b, 'FUEL', 0, 2.015, -.369, .127)
      b.box(black, -.22, 1.15, -.292, .29, .24, .035)
      row(4, .061, (x, i) => row(3, .06, y => b.box(i === 3 ? gold : silver, x - .22, y + 1.25, -.315, .044, .037, .02)))
      row(5, .042, y => b.box(charcoal, 0, .48 + y, -.258, .48, .016, .009))
      b.box(steel, 0, .82, -.257, .8, .25, .025)
    }
    row(3, .25, (x, i) => {
      b.box([petrol, gold, red][i], x, .855, -.28, .21, .18, .046)
      if (!simple) label(b, ['95', '98', 'D'][i], x, .897, -.31, .085, i === 1 ? navy : lamp)
    })
  })
  b.ring(2, i => {
    const colour = i ? flame : petrol
    b.box(rubber, .511, 1.12, 0, .09, .58, .24).box(steel, .544, 1.16, 0, .09, .085, .26)
    b.box(steel, .553, 1.83, .1, .1, .15, .12)
    // Breakaway coupling, loop of hose, handle with an open trigger guard and bent spout.
    b.bar(rubber, [[.57, 1.88, .1], [.76, 1.72, .13], [.8, .57, .15], [.75, .2, .01], [.63, .21, -.18], [.62, .68, -.17], [.63, 1.17, -.09]], .027, 7, simple ? 2 : 5)
    b.bar(steel, [[.63, 1.14, -.09], [.64, 1.26, -.09]], .041, 8)
    b.bar(colour, [[.64, 1.24, -.09], [.68, 1.49, -.06], [.61, 1.55, .01]], .061, 8)
    b.bar(steel, [[.61, 1.55, .01], [.58, 1.61, .06], [.49, 1.65, .07]], .029, 8)
    b.bar(colour, [[.65, 1.29, -.09], [.58, 1.31, -.09], [.56, 1.46, -.09], [.66, 1.48, -.06]], .021)
    b.beam(steel, [.64, 1.46, -.08], [.61, 1.34, -.08], .025)
  })
}

function canopy(b, w, d) {
  b.box(white, 0, 4.08, 0, w - .2, .12, d - .2).box(charcoal, 0, 4.2, 0, w - .08, .09, d - .08)
  b.box(flame, 0, 4.375, 0, w, .465, d - .14).box(gold, 0, 4.29, 0, w, .085, d - .14)
  b.box(pearl, 0, 4.84, 0, w - .14, .06, d - .14)
  row(Math.floor(w / 1.2), 1.15, x => b.box(silver, x, 4.9, 0, .046, .034, d - .24))
  row(Math.ceil(w / 3), 2.8, x => row(Math.ceil(d / 4), 3.3, z => {
    b.box(steel, x, 4.04, z, 1.33, .05, .52).box(lamp, x, 4.025, z, 1.21, .025, .42)
  }))
  b.ring(2, () => {
    // The light box and its lettering are inset from the perimeter of the roof.
    b.box(navy, 0, 4.25, -d / 2 + .132, 3.04, .6, .21)
    label(b, 'FUEL', 0, 4.38, -d / 2 + .014, .35)
  })
}

function island(b, w) {
  const a = w / 2, outline = [[-a, -.34], [.25 - a, -.59], [a - .25, -.59], [a, -.34], [a, .34], [a - .25, .59], [.25 - a, .59], [-a, .34]]
  b.floor(gold, outline, 0, .125).floor(cement, outline.map(([x, z]) => [x * .98, z * .92]), .125, .025)
}
function pillar(b, x, n) {
  b.box(white, x, .15, 0, .43, 3.94, .46).box(steel, x, .15, 0, .49, .31, .52)
  b.box(flame, x, 2.62, 0, .47, .77, .5).box(gold, x, 2.58, 0, .47, .05, .5)
  b.at(x, 0, 0, 0, () => b.ring(2, () => label(b, String(n), 0, 2.82, -.269, .34)))
  b.taper(silver, x, 3.8, 0, .45, .48, .95, .88, .28)
}
function smallCanopy(b) {
  island(b, 3.9)
  b.at(0, .15, 0, 0, () => dispenser(b, true))
  sides.forEach((s, i) => pillar(b, s * 1.48, i + 1))
  canopy(b, 7.8, 4.8)
}

function forecourtSign(b) {
  b.box(cement, 0, 0, 0, 2.28, .25, .9).box(white, 0, .25, 0, 1.7, 5.9, .42)
  b.box(navy, 0, 2.24, 0, 2, 2.7, .52).box(flame, 0, 4.94, 0, 2.06, 1.42, .56)
  b.box(gold, 0, 4.93, 0, 2.08, .1, .59)
  b.ring(2, () => {
    label(b, 'FUEL', 0, 5.47, -.303, .414)
    for (const [i, price] of ['1.69', '1.89', '1.59'].entries()) {
      const y = 4.15 - i * .82
      b.box(black, 0, y - .09, -.264, 1.87, .64, .036)
      b.box([petrol, gold, red][i], .65, y - .05, -.296, .4, .55, .039)
      label(b, ['95', '98', 'D'][i], .65, y + .14, -.328, .168, i === 1 ? navy : lamp)
      label(b, price, -.24, y + .08, -.3, .315, [lcd, lamp, matte(0xff9572)][i])
    }
  })
}

function doors(b, x, z) {
  b.box(charcoal, x, .04, z, 3.6, 3.02, .34)
  for (const s of sides) {
    b.box(blue, x + s * .85, .17, z - .19, 1.62, 2.66, .055)
    b.box(steel, x + s * .18, .94, z - .277, .045, .72, .11)
  }
  b.box(pearl, x, 1.25, z - .227, 3.36, .12, .018).box(lamp, x, 2.96, z - .2, 2.41, .063, .08)
}
function shop(b) {
  b.box(['plaster', 0xf1e8d6], 0, 0, 0, 16, 4.18, 7.2).box(charcoal, 0, 0, 0, 16.1, .42, 7.3)
  b.box(navy, 0, 3.31, -.34, 16.46, .96, 8.2).box(flame, 0, 4.27, -.34, 16.54, .23, 8.28)
  b.box(gold, 0, 3.28, -.34, 16.55, .09, 8.3).box(silver, 0, 4.5, -.34, 16.2, .08, 7.9)
  label(b, 'MART', 0, 3.51, -4.48, .55)
  doors(b, 0, -3.64)
  b.pair(4.7, () => {
    b.box(tint, 0, .53, -3.62, 5.53, 2.59, .09)
    row(5, 1.37, x => b.box(steel, x, .47, -3.71, .07, 2.72, .12))
    b.box(pearl, 0, 2.62, -3.72, 5.61, .09, .08).box(gold, 0, 1.25, -3.72, 5.61, .095, .08)
    // Printed window cards, sills, downlights and roof condensers.
    row(3, 1.37, (x, i) => {
      b.box([petrol, flame, navy][i], x + .68, 1.46, -3.695, .84, .93, .035)
      row(3, .115, y => b.box(lamp, x + .68, 1.8 + y, -3.717, .59, .044, .018))
      b.box(lamp, x, 3.235, -4.03, .86, .06, .32)
    })
    b.box(white, 0, 4.58, .6, 2.74, .82, 1.75)
    b.pair(.65, () => {
      b.post(steel, 0, 5.4, .6, .54, .54, .09).post(black, 0, 5.49, .6, .45, .45, .018)
      row(6, .125, x => b.box(silver, x, 5.51, .6, .023, .017, .72))
    })
  })
  b.box(cement, 0, 0, -4.16, 16.22, .09, 1.16)
  for (const x of [-7.64, -2.4, 2.4, 7.64]) b.post(gold, x, .09, -4.44, .095, .095, .95, 10).post(charcoal, x, .77, -4.44, .1, .1, .12, 10)
  // Ice chest with a sliding lid.
  b.box(white, -6.4, .09, -4.13, 1.72, .94, .73).box(blue, -6.4, 1.03, -4.13, 1.75, .09, .76)
  label(b, 'ICE', -6.4, .41, -4.51, .32, petrol)
}

// Drive parallel to X: three unobstructed aisles, with a cross aisle at either end.
const islands = sides.flatMap(s => [-6, 1.6].map(z => [4.6 * s, z, s]))
function station(b) {
  b.box(apron, 0, 0, 0, 34, .024, 30)
  b.at(0, 0, 11, 0, () => shop(b)).at(13.5, 0, -12, 0, () => forecourtSign(b))
  b.at(0, 0, -2.2, 0, () => canopy(b, 18.4, 13.8))
  islands.forEach(([x, z, s], i) => b.at(x, 0, z, 0, () => {
    island(b, 4.66)
    pillar(b, -1.29 * s, i + 1)
    b.at(s * .32, .15, 0, 0, () => dispenser(b))
    b.pair(1.95, () => {
      b.post(gold, 0, .15, 0, .098, .098, .94, 10)
      for (const y of [.5, .81]) b.post(black, 0, y, 0, .102, .102, .1, 10)
    })
    // Fire bottle and bin beside the column.
    b.post(red, -.8 * s, .15, 0, .145, .145, .58, 12).post(white, -.8 * s, .32, 0, .15, .15, .18, 12)
    b.post(red, -.8 * s, .73, 0, .145, .052, .08, 12).box(black, -.8 * s, .81, 0, .21, .07, .06)
    b.box(charcoal, 1.49 * s, .15, 0, .44, .78, .43).box(steel, 1.49 * s, .93, 0, .46, .055, .45)
    b.box(black, 1.49 * s, .98, 0, .32, .015, .27)
    for (const t of sides) line(b, white, 0, t * .95, 6, .11)
  }))
  for (const [z, a] of [[-9.48, 0], [-2.2, 180], [4.16, 0]]) {
    b.pair(9.4, () => b.at(0, .024, z, a, () => b.floor(white, [[-1.6, -.13], [.51, -.13], [.51, -.55], [1.65, 0], [.51, .55], [.51, .13], [-1.6, .13]], 0, .01)))
  }
  row(6, 3, x => b.pair(12, () => line(b, silver, 0, x - 2.2, .03, 2.8)))
  b.pair(12.6, () => row(3, 3, x => line(b, white, x, 11.6, .12, 5.8)))
  b.at(-8.8, 0, 7.8, 0, () => {
    b.box(cement, 0, 0, 0, 1.42, .12, 1.3).box(petrol, 0, .12, 0, .74, 1.66, .62)
    b.box(white, 0, 1.78, 0, 1, .43, .71).box(charcoal, 0, 1.02, -.32, .5, .54, .06)
    label(b, 'AIR', 0, 1.89, -.37, .22, petrol)
    b.bar(rubber, [[.26, 1.21, -.35], [.55, .92, -.28], [.59, .24, 0], [.48, .18, .14], [.42, 1.39, .06], [.36, 1.47, 0]], .03, 7, 5)
  })
}

// ---- Passenger jet ---------------------------------------------------------
// Stations from radome to exhaust: Z, radius, height of section centre.
const hull = [
  [-18.9, .02, 3.48], [-18.77, .44, 3.49], [-18.35, .9, 3.54], [-17.6, 1.29, 3.62], [-16.6, 1.62, 3.79],
  [-15.5, 1.86, 3.89], [-14.1, 1.94, 3.92], [10.5, 1.94, 3.92], [12.5, 1.86, 3.97], [14.5, 1.58, 4.12],
  [16.3, 1.1, 4.45], [17.4, .66, 4.74], [18.55, .24, 4.9], [18.8, .18, 4.93],
]
function shell(z, a, offset = 0) {
  let k = 1
  while (k < hull.length - 1 && hull[k][0] < z) k++
  const [p, r, y] = hull[k - 1], [q, R, Y] = hull[k], t = (z - p) / (q - p), radius = mix(r, R, t) + offset
  return [Math.sin(a) * radius, mix(y, Y, t) + Math.cos(a) * radius, z]
}
function cabin(b, colour, trim, style) {
  const n = hull.length - 1
  b.skin(white, 40, n, (u, v) => shell(hull[Math.round(v * n)][0], -u * TAU))
  b.tilt(0, 4.93, 18.79, [90, 0, 0], () => b.post(steel, 0, 0, 0, .185, .156, .11).post(rubber, 0, .11, 0, .125, .125, .01))
  mirror(b, () => {
    // The paint follows the taper at both ends and sweeps up into the fin.
    const stripe = (s, a, d) => b.skin(s, 48, 4, (u, v) => {
      const z = mix(-18.1, 17.45, u), rise = Math.max(0, (z - 5) / 12.45)
      return shell(z, a + d * v - (1.25 + .16 * style) * rise ** 2 + .09 * Math.sin(u * TAU + style), .022)
    })
    stripe(colour, 1.93, .41 + .1 * style)
    stripe(trim, 1.74, .115)
    // Sloped, wraparound cockpit glass. Each pair is [Z, azimuth].
    const top = [[-16.56, .025], [-16.14, .63], [-15.53, .92], [-14.95, 1.16]]
    const bottom = [[-17.46, .025], [-17.15, .76], [-16.24, 1.13], [-15.26, 1.34]]
    for (let i = 0; i < 3; i++) {
      b.skin(pane(0x102838), 6, 3, (u, v) => {
        const edge = (l, k) => mix(l[i][k], l[i + 1][k], .026 + .948 * u)
        return shell(mix(edge(top, 0), edge(bottom, 0), v), mix(edge(top, 1), edge(bottom, 1), v), .019)
      }, { both: true })
    }
    // Oval flush windows and polished surrounds, faceted only at the rim.
    for (let i = 0; i < 31; i++) {
      const z = -12.02 + i * .742
      if (i === 15) continue
      b.skin(silver, 10, 1, (u, v) => shell(z + .174 * Math.cos(TAU * u) * (1 - .16 * v), 1.352 + .13 * Math.sin(TAU * u) * (1 - .16 * v), .016))
      b.skin(tint, 10, 1, (u, v) => shell(z + .148 * Math.cos(TAU * u) * (1 - v), 1.352 + .11 * Math.sin(TAU * u) * (1 - v), .017))
    }
    for (const z of [-13.48, -.89, 11.36]) {
      const door = (s, w, h, out) => b.skin(s, 2, 8, (u, v) => shell(z + (u - .5) * w, 1.5 + (v - .5) * h, out))
      door(steel, 1.03, 1.08, .045)
      door(pearl, .94, 1.035, .053)
      b.box(steel, shell(z, 1.57)[0] + .066, 3.87, z, .044, .079, .29)
      b.skin(tint, 2, 2, (u, v) => shell(z + (u - .5) * .3, 1.23 + .18 * v, .069))
    }
  })
  b.post(red, 0, 5.84, 1, .14, .1, .12, 10)
  b.box(white, 0, 5.81, -7, .07, .42, .39)
}

// Loft a swept foil along [span, height, leading edge, trailing edge, half thickness].
function foil(b, sections, surface) {
  for (let i = 1; i < sections.length; i++) {
    const p = sections[i - 1], q = sections[i]
    const point = (t, u, s) => {
      const f = j => mix(p[j], q[j], t)
      return [f(0), f(1) + s * f(4) * Math.sin(Math.PI * u) ** .68 * (1.28 - .68 * u), mix(f(2), f(3), u)]
    }
    for (const s of sides) {
      b.skin(surface, 10, 1, (u, v) => point(v, s > 0 ? u : 1 - u, s))
      b.skin(steel, 1, 1, (u, v) => point(v, s > 0 ? .09 * u : .09 * (1 - u), s * 1.13))
      if (i === sections.length - 1) b.skin(surface, 10, 1, (u, v) => point(1, s > 0 ? 1 - u : u, s * v))
    }
    for (const u of [.1, .72]) b.beam(steel, point(0, u, 1), point(1, u, 1), .036)
  }
}
function wings(b, colour, trim, style) {
  mirror(b, s => {
    const tip = [16.9, 4.28, 4.68, 6.38, .086]
    foil(b, [[1.1, 3.04, -4.2, 5.89, .47], [5.8, 3.29, -1.92, 5.66, .32], [11.2, 3.75, 1.16, 5.87, .21], tip], pearl)
    const lift = [2.28, 1.23, .79][style]
    foil(b, [tip, [17.38, 4.54, 4.99, 6.47, .071], [17.94 + .38 * style, 4.54 + lift, 6.03, 6.71, .044]], colour)
    b.ball(s > 0 ? petrol : red, 16.91, 4.3, 4.73, .134, 8)
    foil(b, [[.48, 4.74, 11.4, 17.21, .22], [6.41, 5.62, 15.65, 17.43, .072]], pearl)
    for (const [x, y, z] of [[4.7, 3.12, 5.8], [8, 3.34, 5.88], [11.2, 3.64, 6.09]]) {
      b.at(x, y, z, 0, () => b.ball(silver, 0, 0, 0, .184, 8), [1, .83, 6.5])
    }
    // Pylon, nacelle, intake lip and the two concentric exhausts.
    b.at(5.8, 0, 0, 90, () => b.slab(silver, [[-3.57, 2.65], [-2.74, 3.49], [.91, 3.42], [-1.34, 2.06]], .43))
    b.tilt(5.8, 1.9, -4.5, [90, 0, 0], () => {
      b.turned(colour, 0, 0, 0, [[1.17, .01], [1.26, .4], [1.31, 1], [1.27, 1.83], [1.1, 2.67], [1, 2.8]], 24)
      b.turned(steel, 0, 0, 0, [[.94, .46], [1, .04], [1.055, -.078], [1.13, -.072], [1.18, .018]], 24)
      b.post(black, 0, .39, 0, .96, .96, .043, 24)
      b.ring(14, () => b.floor(charcoal, [[0, -.17], [.11, -.51], [.42, -.85], [.16, -.92], [-.07, -.5], [-.06, -.19]], .354, .036))
      b.post(silver, 0, .137, 0, .048, .237, .246).post(white, 0, .15, 0, .072, .077, .016)
      b.post(rubber, 0, 2.77, 0, 1, .93, .23, 24).post(steel, 0, 3, 0, .67, .58, .63)
      b.post(black, 0, 3.63, 0, .49, .49, .024).post(steel, 0, 3.65, 0, .27, .036, .53)
    })
  })
  // Two-colour swept tail, set into the spine of the fuselage.
  b.at(0, 0, 0, 90, () => {
    const apex = 15.51 - .39 * style
    b.slab(colour, [[8.81, 5.64], [11.23, 6.29], [apex, 11.62], [17.44, 11.62], [17.19, 5.06], [13.1, 4.92]], .31)
    b.slab(trim, [[11.22, 6.39], [13.31, 8.29], [17.33, 9.19], [17.37, 10.83], [13.8, 9.26]], .337)
    b.slab(white, [[12.4, 6.33], [14, 7.55], [17.31, 8.46], [17.31, 8.8], [13.88, 7.96]], .346)
    b.box(lamp, 17.32, 11.59, 0, .21, .077, .32)
  })
}

function wheel(b, x, r, z, w, n = 12) {
  b.tilt(x, r, z, [0, 0, -90], () => {
    b.post(rubber, 0, -w * .5, 0, r, r, w, n)
    b.post(steel, 0, -w * .53, 0, r * .55, r * .55, w * 1.06, n)
    if (r >= .38) b.post(pearl, 0, -w * .56, 0, r * .27, r * .27, w * 1.12, 8)
  })
}
function gear(b, x, z, r, h, stretch) {
  b.at(x, 0, z, 0, () => {
    b.pair(r * .52, () => wheel(b, 0, r, 0, r * .76, 16))
    b.box(steel, 0, r * .88, 0, r * .74, r * .34, r * .36)
    b.post(steel, 0, r, 0, .098, .098, h - r, 10).post(silver, 0, 1.18, 0, .16, .16, h - 1.18, 10)
    b.beam(steel, [0, r + .31, 0], [-x * .26, h, -.91], .13)
    b.beam(white, [0, r + .14, 0], [0, h, 1.12], .086)
    b.box(lamp, 0, 1.56, -.168, .31, .155, .09)
  }, [1, 1, 1 / stretch])
}
function jet(b, colour = paint(0x166890), trim = gold, style = 0, stretch = 1) {
  cabin(b, colour, trim, style)
  wings(b, colour, trim, style)
  gear(b, 0, -13.1, .39, 2.22, stretch)
  for (const s of sides) gear(b, s * 3.35, 2.8, .56, 3.12, stretch)
}
const mainGear = sides.map(s => [s * 3.35, 2.8, 1, 1.12, 0, 3.12])
const noseGear = [0, -13.1, .7, .78, 0, 2.22]
const body = [0, -.78, 3.79, 32, 2.04, 5.79]
const fin = [0, 14.9, .33, 4.44, 5.6, 11.62]
const jetContacts = [body, [0, -17.72, 2.34, 2.36, 2.57, 4.85], [0, 16.72, 1.78, 3, 3.49, 5.29],
  noseGear, ...mainGear, fin, [0, 15.68, 11, 2.71, 4.81, 5.65], ...sides.flatMap(s => [
    [s * 5.8, -2.94, 2.48, 3.12, .65, 3.19], [s * 4.07, 1.74, 4.5, 7.1, 2.92, 3.54],
    [s * 8.97, 2.7, 5.35, 5, 3.28, 3.86], [s * 14.53, 4.59, 5.9, 2.37, 3.84, 4.49], [s * 17.58, 5.96, .43, .91, 4.46, 6.7],
  ])]

// ---- The stands ------------------------------------------------------------
function cab(b, s) {
  b.box(charcoal, 0, .28, 0, 1.98, .39, 3.48).box(s, 0, .62, -.08, 2.11, .59, 3.6)
  b.taper(tint, 0, 1.2, -.48, 1.95, 1.93, 1.8, 1.58, .98).box(white, 0, 2.16, -.48, 2, .14, 1.79)
  b.box(steel, 0, .53, -1.9, 2.13, .18, .16).box(charcoal, 0, .77, -1.9, .88, .3, .04)
  b.post(orange, .55, 2.3, -.41, .128, .102, .2, 8)
  b.corners(.91, 1.14, () => wheel(b, 0, .38, 0, .35, 8))
  for (const k of sides) {
    b.box(lamp, k * .77, .87, -1.91, .35, .19, .07).box(red, k * .8, .83, 1.74, .25, .16, .055)
    for (const j of sides) b.beam(white, [k * .97, 1.2, -.48 + j * .96], [k * .9, 2.19, -.48 + j * .79], .104)
    b.box(steel, k * .95, 1.18, -.48, .096, 1, .085)
  }
}
function baggage(b, accent) {
  cab(b, gold)
  for (const z of [3.7, 7.3]) b.at(0, 0, z, 0, () => {
    b.box(steel, 0, .36, -1.66, .16, .13, 1.27).box(charcoal, 0, .42, 0, 1.8, .19, 2.89)
    b.corners(.81, 1.04, () => wheel(b, 0, .269, 0, .2, 8))
    b.box(pearl, 0, 1.89, 0, 1.85, .09, 2.95)
    b.corners(.85, 1.38, () => b.box(accent, 0, .6, 0, .083, 1.3, .1))
    for (const t of sides) {
      b.box(silver, 0, .59, t * 1.36, 1.7, 1.31, .088)
      b.box(steel, t * .85, .94, 0, .068, .077, 2.74)
    }
    row(4, .642, (x, i) => row(2, .48, (y, j) => {
      b.box([navy, red, petrol, accent, charcoal][i + j], 0, 1.09 + y, x, 1.48 - j * .12, .48, .59)
      b.box(steel, 0, 1.11 + y, x, 1.5 - j * .12, .44, .041)
    }))
  })
}
function service(b, accent, stairs) {
  b.at(0, 0, -2.63, 0, () => cab(b, white))
  b.box(steel, 0, .41, 1.65, 2.21, .29, 5.58).box(accent, 0, .7, 1.65, 2.26, .21, 5.62)
  b.corners(.99, .61, () => wheel(b, 0, .45, 2.76, .35, 8))
  if (stairs) {
    for (let i = 0; i < 13; i++) b.box(pearl, 0, .91 + .2 * i, 3.97 - i * .29, 1.89, .21, .31)
    b.box(silver, 0, 3.32, -2.12, 2.04, .2, 4.98)
    for (const t of sides) {
      b.beam(white, [.94 * t, 3.35, .31], [.94 * t, .85, 4.08], .16, .32)
      b.bar(gold, [[.94 * t, 4.51, -4.58], [.94 * t, 4.51, .38], [.94 * t, 2.02, 4.08]], .056)
      for (let i = 0; i < 5; i++) b.box(steel, .94 * t, 3.45 - .62 * i, .38 + .93 * i, .064, 1.08, .061)
      for (const z of [-4.54, -2.25]) b.box(white, .94 * t, 3.44, z, .095, 1.1, .088)
      b.box(steel, .85 * t, .84, -.36, .12, 2.54, .12).box(steel, .85 * t, 2.26, -3.32, .12, 1.09, .12)
    }
  } else {
    b.pair(.81, () => {
      for (const s of sides) b.beam(steel, [0, .87, 1.68 + s * 2.1], [0, 2.82, 1.68 - s * 2.1], .23)
    })
    b.box(white, 0, 2.78, 1.51, 2.45, 2.37, 5.93).box(accent, 0, 3.42, 1.51, 2.49, .49, 5.98)
    b.box(silver, 0, 2.89, 4.5, 2.23, 2.15, .076)
    row(10, .201, y => b.box(steel, 0, 3.96 + y, 4.54, 2.24, .038, .055))
    b.box(silver, 0, 2.84, 4.6, 1.92, .16, .69)
  }
}

function jetway(b, length, elbow, code, accent) {
  // Two telescoping glazed sections; the last metre is a concertina seal.
  const d = length / 2
  for (const i of [0, 1]) {
    const z = -(i + .5) * d, w = 3.47 - i * .32, n = Math.ceil(d / 1.48)
    b.box(steel, 0, 2.69, z, w, .46, d).box(blue, 0, 3.15, z, w - .23, 2.21, d)
    b.box(pearl, 0, 5.36, z, w, .52, d).box(accent, 0, 3.18, z, w, .23, d)
    b.pair(w / 2 - .09, () => {
      row(n + 1, d / n, (v, k) => {
        b.box(pearl, 0, 3.15, z + v, .155, 2.22, .118)
        if (k < n) b.beam(silver, [0, 3.41, z + v], [0, 5.37, z + v + d / n], .085)
      })
    })
    b.box(silver, 0, 5.87, z, 1.33, .45, 2.03)
    row(6, .25, v => b.box(steel, 0, 6.32, z + v, 1.02, .024, .077))
  }
  b.post(white, 0, 2.6, -length, 1.81, 1.81, 3.23).post(accent, 0, 3.4, -length, 1.829, 1.829, .43)
  b.post(steel, 0, 5.83, -length, 1.91, 1.91, .23).box(tint, 0, 3.84, -length - 1.69, 1.68, 1.33, .31)
  b.at(0, 0, -length, elbow ? -90 : 0, () => {
    b.box(rubber, 0, 2.89, -2.4, 2.35, 2.73, 2.72)
    row(7, .27, z => b.box(charcoal, 0, 2.8, -2.54 + z, 2.54, 2.92, .17))
  })
  b.at(0, 0, 2 - length, 0, () => {
    b.box(steel, 0, .38, 0, 2.78, .29, .72)
    b.pair(1.13, () => {
      wheel(b, 0, .39, 0, .39, 12)
      b.post(silver, 0, .61, 0, .19, .19, 2.16, 8).post(charcoal, 0, .68, 0, .24, .24, .98, 8)
    })
  })
  b.pair(1.13, () => b.box(steel, 0, 5.86, -1.46, .22, .61, .26))
  b.box(navy, 0, 6.4, -1.48, 5.22, 2.68, .47).box(gold, 0, 6.42, -1.73, 5.05, 2.65, .14)
  label(b, code, 0, 6.98, -1.89, 1.55, black)
}

function pavement(b, width, front, back, gateX, sideOn, stretch) {
  const z = (back - front) / 2, d = front + back
  b.box(apron, 0, 0, z, width, .024, d)
  const joint = ['apron', 0x777e84]
  row(13, width / 14, x => b.box(joint, x, .021, z, .038, .008, d))
  row(11, d / 12, a => b.box(joint, 0, .021, z + a, width, .008, .04))
  const f = 62 - front
  b.box(['apron', 0x656e7a], 0, .024, back - 4.42, width, .008, 8.84)
  for (const a of [-2, 2]) line(b, white, 0, f - 7.32 + a, width, .13)
  row(21, width / 21, x => {
    if (Math.abs(Math.abs(x) - 28) > 5.3) line(b, white, x, back - 4.42, 2.45, .16)
    line(b, white, x, f - 7.32, 2.8, .15)
  })
  b.pair(28, () => row(10, .82, x => line(b, white, x, back - 4.42, .39, 8.72)))
  for (const x of [gateX, -gateX]) {
    b.at(x, 0, f, 0, () => {
      b.pair(21, () => {
        line(b, red, 0, -32.3, .18, 42)
        line(b, white, .27, -32.3, .088, 42)
        row(5, 1.7, z => line(b, white, 0, z - 58, .24, 1.07))
      })
      line(b, red, 0, -11.3, 42, .18)
      const parallel = sideOn && x === gateX
      if (parallel) line(b, gold, 0, -29.45, 38, .22)
      else line(b, gold, 0, -39.5, .22, 45)
      row(4, 1.31, a => {
        if (parallel) line(b, gold, -13.1 * stretch + a, -29.45, .16, 3.08)
        else line(b, gold, 0, a - 35.3 + 13.1 * (x === gateX ? stretch : 1), 3.08, .16)
      })
    })
  }
  row(13, width / 13, x => {
    b.post(steel, x, .02, 1.11 - front, .19, .16, .13, 6)
    b.post(matte(0x20bbf2), x, .15, 1.11 - front, .12, .08, .12, 6)
  })
}

function floodlights(b, h) {
  b.post(steel, 0, 0, 0, .32, .14, h, 10).box(charcoal, 0, h - 1.14, 0, 5.03, .17, .41)
  b.tilt(0, h - .65, -.26, [-26, 0, 0], () => row(5, .96, x => {
    b.box(steel, x, -.46, 0, .89, .92, .41).box(lamp, x, -.36, -.22, .71, .72, .08)
  }))
  b.post(red, 0, h, 0, .18, .12, .31, 8)
}

// ---- Towers and terminal architecture --------------------------------------
function cabRoof(b, y, accent) {
  b.post(steel, 0, y, 0, 3.4, 6.72, 2.85, 16).post(white, 0, y + 2.85, 0, 6.72, 6.72, 1.15, 16)
  gallery(b, y + 4, 6.66, 2.14, 6.66, pearl, blue, 16, .21)
  b.post(silver, 0, y + 6.14, 0, 7.61, 7.61, .48, 16)
  gallery(b, y + 6.62, 6.21, 4.65, 7.33, charcoal, pane(0x35647c), 16, .16)
  b.post(accent, 0, y + 11.27, 0, 7.67, 7.67, .56, 16)
  b.post(white, 0, y + 11.83, 0, 7.65, 5.59, .87, 16)
  b.ring(16, () => {
    b.box(steel, 0, y + 6.62, -7.52, .083, 1.1, .083)
    for (const h of [7.23, 7.71]) b.beam(steel, [0, y + h, -7.52], [2.878, y + h, -6.948], .081)
  })
  b.ring(4, i => {
    const h = i % 2 ? 3.55 : 5.28
    b.post(steel, 0, y + 12.62, -4.46, .148, .078, h, 8).post(red, 0, y + 12.62 + h, -4.46, .13, .11, .26, 8)
  })
  b.post(steel, 0, y + 12.66, 0, 2.89, 2.34, .86)
  b.ball(pearl, 0, y + 15.26, 0, 2.49, 16)
}
function tower(b) {
  b.box(cement, 0, 0, 0, 13, .32, 13).box(pearl, 0, .32, 0, 12.4, 5, 12.4)
  b.box(steel, 0, 5.32, 0, 12.95, .48, 12.95)
  b.ring(4, () => {
    b.box(blue, 0, 3.42, -6.22, 11.78, 1.55, .082)
    row(8, 1.41, x => b.box(steel, x, 3.4, -6.3, .128, 1.64, .1))
  })
  doors(b, 0, -6.24)
  b.post(cement, 0, 5.8, 0, 4.78, 3.34, 30, 12)
  b.ring(4, () => {
    b.beam(tint, [0, 5.8, -4.75], [0, 35.8, -3.29], 1.49, .25)
    b.pair(1.11, () => b.beam(white, [0, 5.8, -4.65], [0, 35.8, -3.26], .47, .77))
    row(12, 2.31, y => b.box(steel, 0, 20.68 + y, -4.04 + y * .0487, 1.82, .13, .24))
  })
  b.post(pearl, 0, 32, 0, 3.62, 4.24, 1.7, 12).post(red, 0, 33.7, 0, 4.24, 4.24, .81, 12)
  b.post(white, 0, 34.51, 0, 4.24, 3.4, 1.29, 12)
  cabRoof(b, 35.8, red)
}

// Plane silhouette and code are readable from both apron and kerb.
function wayfinding(b, text, h, accent) {
  const y = Math.min(7.84, h - 5.32), w = text.length * 3.5 + 6.45
  b.box(charcoal, 0, y, -.53, w + .44, 4.88, .91).box(navy, 0, y + .09, -1.02, w, 4.69, .2)
  b.box(accent, w / 2 - 2.47, y + .12, -1.18, 4.7, 4.63, .18)
  b.at(w / 2 - 2.46, y + 2.34, -1.3, 0, () => {
    b.slab(white, [[0, 2], [.19, 1.76], [.24, .56], [1.71, -.34], [1.71, -.71], [.22, -.24], [.14, -1.41], [.61, -1.76], [.61, -1.96], [0, -1.83], [-.61, -1.96], [-.61, -1.76], [-.14, -1.41], [-.22, -.24], [-1.71, -.71], [-1.71, -.34], [-.24, .56], [-.19, 1.76]], .1)
  })
  label(b, text, -2.54, y + .74, -1.26, 3.33)
}
function terminal(b, t) {
  const { w, d, h, accent, glass, code } = t
  b.box(cement, 0, 0, 0, w, 1.12, d).box(glass, 0, 1.12, 0, w, h - 1.12, d)
  for (const [y, a, s] of [[.98, .16, steel], [3.44, .68, pearl], [4.1, .19, accent], [h - .46, .49, silver]]) {
    b.box(s, 0, y, 0, w + .51, a, d + .51)
  }
  walls(b, w, d, (length, i) => {
    const n = Math.round(length / 3), p = length / n
    row(n, p, (x, j) => {
      b.box(steel, x - p / 2, 1.12, -.071, .128, h - 1.2, .26)
      if (j % 4 === 1) b.box(silver, x - p / 2, .1, -.16, .38, h - .1, .63)
      if (j % 7 === 0 || j % 7 === 3) b.box(i % 2 ? tint : blue, x, 4.35, -.026, p - .12, h - 4.92, .075)
      if (j % 3 !== 2) b.box(lamp, x, 3.29, -.14, p - .41, .069, .13)
    })
    row(Math.floor((h - 5) / 2), 1.96, y => b.box(silver, 0, (h + 4) / 2 + y, -.108, length, .093, .2))
    if (i % 2) return
    b.at(0, 0, code === 'BOM' ? -1.11 : 0, 0, () => wayfinding(b, code, h, accent))
    if (i === 0) {
      // Service shutters between stands.
      b.pair(8.15, () => {
        b.box(charcoal, 0, .03, -.29, 4.74, 3.27, .47)
        row(9, .31, y => b.box(silver, 0, 1.36 + y, -.54, 4.11, .284, .093))
        b.box(gold, 0, 2.87, -.57, 4.34, .17, .082)
      })
    } else {
      b.box(cement, 0, 0, -1.35, w, .127, 2.73)
      b.box(pearl, 0, 4.41, -2.34, w - 3, .38, 4.91).box(accent, 0, 4.57, -4.85, w - 3.11, .21, .22)
      row(4, w / 4.36, x => {
        doors(b, x, -.44)
        b.box(navy, x, 3.28, -.57, 5.5, .99, .42)
        label(b, x < 0 ? 'OUT' : 'IN', x, 3.49, -.83, .51)
        b.pair(2.82, () => {
          b.beam(steel, [x, 6.78, 0], [x, 4.74, -4.62], .086)
          b.box(lamp, x, 4.34, -2.46, 1.74, .087, .4)
        })
      })
    }
  })
}

// The roof is sampled on the same grid as its beams, so the trim hugs the skin.
function roof(b, surface, nx, nz, point, depth = .56, fascia = white) {
  b.skin(surface, nx, nz, (u, v) => point(u, 1 - v), { both: true })
  for (const k of [0, 1]) for (const across of [true, false]) {
    b.skin(fascia, across ? nx : nz, 1, (u, v) => {
      const [x, y, z] = across ? point(u, k) : point(k, u)
      return [x, y - depth * v, z]
    }, { both: true })
  }
}

// Glazed infill under a non-planar roof, sampling the height at the wall,
// inside the overhang. End screens can have a different run of mullions.
function infill(b, w, d, h, height, longs = true) {
  walls(b, w, d, (length, i) => {
    if (!longs && i % 2 === 0) return
    const n = i % 2 ? 14 : 32
    const rise = x => i % 2 ? height(i === 1 ? w / 2 : -w / 2, i === 1 ? x : -x) : height(i === 0 ? x : -x, i === 0 ? -d / 2 : d / 2)
    b.skin(blue, n, 1, (u, v) => {
      const x = (u - .5) * length
      return [x, mix(h, rise(x), v), 0]
    }, { both: true })
    row(n + 1, length / n, x => b.box(silver, x, h - .2, 0, .17, rise(x) - h + .2, .24))
  })
}
function seam(b, s, n, f, r = .1) {
  const pts = series(n + 1, i => f(i / n))
  for (let i = 0; i < n; i++) b.beam(s, pts[i], pts[i + 1], r)
}
function clerestory(b, x, y, z, w, d, h, s) {
  b.box(s, x, y, z, w, h, d).box(white, x, y + h, z, w + .77, .39, d + .77)
  b.box(ice, x, y + h + .39, z, w - 1.3, .16, d - 1.3)
  const n = Math.round(w / 3.8)
  row(n, w / n, a => {
    b.box(white, x + a, y, z, .14, h, d + .27)
    b.box(silver, x + a, y + h + .55, z, .14, .08, d - .94)
  })
}

// Bengaluru: warm timber soffits, deep coffered eaves and hanging gardens.
const timber = ['wood', 0xe9aa64], bronze = paint(0xb7803e)
function planting(b, x, y, z, w, n) {
  b.box(bronze, x, y, z, w, .67, 1.44)
  row(n, w / n, (a, i) => {
    b.at(x + a, y + .69, z, 0, () => b.ball(matte([0x3e713e, 0x739741, 0x548449][i % 3]), 0, 0, 0, .92, 5, .83 + .43 * (i % 3)), [w / n * .71, 1, 1.2])
  })
}
function garden(b, { w, d, h }) {
  b.box(timber, 0, h, 0, w + 10, 1.19, d + 13)
  b.box(bronze, 0, h + 1.19, 0, w + 10.36, .34, d + 13.42)
  b.box(pearl, 0, h + 1.53, 0, w + 9.97, .15, d + 13)
  row(5, 21, (x, i) => clerestory(b, x, h + 1.67, 0, 17.5, 22, i % 2 ? 1.85 : 2.85, tint))
  row(39, 3, x => b.box(timber, x, h - .54, 0, .36, .58, d + 13.43))
  b.ring(2, () => {
    const f = -d / 2
    row(5, 1.27, z => b.box(timber, 0, h - .44, f - 3.46 + z, w + 10.27, .56, .26))
    planting(b, 0, h + 1.67, f - 3.5, w + 6, 44)
    b.pair(31.5, () => {
      row(4, 12, x => {
        for (const a of [-.51, 0, .51]) b.post(timber, x + a, .03, f - .36, .185, .22, h - .03, 8)
        for (const s of sides) b.beam(timber, [x, h - 4, f - .39], [x + s * 3, h - .39, f - 4.5], .48)
      })
      row(3, 12, (x, i) => {
        const y = h - (i === 1 ? 4 : 5.55)
        b.pair(2.35, () => b.box(steel, x, y, f - 2.91, .062, h - y, .062))
        planting(b, x, y, f - 2.91, 6.68, 5)
        row(7, .85, (a, j) => b.post(matte(0x557935), x + a, y - 1.42 + j % 3 * .43, f - 3.48, .048, .24, 1.52 - j % 3 * .43, 5))
      })
    })
  })
}

// Delhi: shallow silver waves across a long concourse, with a sawtooth row of roof lights.
function crests(b, { w, d, h, accent }) {
  const W = w + 8, D = d + 11
  const point = (u, v) => [W * (u - .5), h + .32 + 3.82 * Math.sin(TAU * u * 2) ** 2 + 1.25 * (2 * v - 1) ** 2, D * (v - .5)]
  roof(b, pearl, 48, 6, point, .9, silver)
  for (let i = 0; i <= 48; i += 2) seam(b, i % 6 ? silver : white, 6, v => point(i / 48, v), i % 6 ? .14 : .34)
  for (const v of [0, 1]) seam(b, accent, 48, u => point(u, v), .39)
  infill(b, w, d, h, (x, z) => point(.5 + x / W, .5 + z / D)[1])
  row(4, W / 4, x => {
    b.box(tint, x, h + 3.33, 0, 8.44, 1.99, d - 2.6)
    b.box(silver, x, h + 5.32, 0, 8.65, .21, d - 2.25)
    row(6, 4.6, z => b.tilt(x, h + 5.54, z, [-12, 0, 0], () => b.box(ice, 0, .24, 0, 7.91, .16, 3.87)))
  })
  b.ring(2, () => row(8, W / 8.5, x => {
    if (Math.abs(x) < 10) return
    for (const k of sides) b.beam(silver, [x, 4.3, -d / 2], [x + k * 5.6, h + 1.21, -d / 2 - 3.93], .39)
    b.box(orange, x, 4.28, -d / 2 - .38, .77, 2.1, .64)
  }))
}

// Mumbai: tree capitals flare into white perforated coffers under a scalloped edge.
function petals(b, { w, d, h }) {
  b.box(pearl, 0, h, 0, w + 2, .84, d + 3)
  row(6, 16, x => row(3, 16, z => {
    b.at(x, h, z, 0, () => {
      b.taper(white, 0, 0, 0, 12.5, 12.5, 15.61, 15.61, 1.21)
      b.post(white, 0, 1.21, 0, 8.24, 8.24, .58, 12, TAU / 24)
      b.post(silver, 0, 1.79, 0, 4.49, 4.06, .37, 12)
      b.post(blue, 0, 2.16, 0, 3.94, 2.79, 1, 12)
      b.ring(6, () => b.post(ice, 0, 1.8, -6.23, 1.06, .91, .21, 4))
    })
  }))
  b.ring(2, () => row(6, 16, x => {
    const z = -d / 2 - .7
    b.at(x, 0, z, 0, () => {
      b.turned(white, 0, 0, 0, [[.8, 0], [.76, 4], [.96, h - 6], [1.54, h - 4.1], [3.19, h - 2.1], [5.36, h - .89], [7.53, h + .29]], 12)
      b.ring(6, () => {
        b.beam(pearl, [0, h - 6.2, -.97], [0, h - 2.14, -3.29], .21)
        b.beam(pearl, [0, h - 2.14, -3.29], [0, h + .25, -7.66], .25)
        b.tilt(0, h - 1.31, -4.75, [29, 0, 0], () => b.post(bronze, 0, -.12, 0, .51, .63, .21, 6))
      })
    })
  }))
}

// Heathrow: a single-span roof with exposed end bows, pins and inclined legs.
function bowstring(b, { w, d, h }) {
  const W = w + 11, D = d + 14
  const point = (u, v) => [W * (u - .5), h + .35 + 9 * Math.sin(Math.PI * u), D * (v - .5)]
  roof(b, silver, 32, 1, point, 1.07)
  infill(b, w, d, h, x => point(.5 + x / W, 0)[1])
  row(31, W / 32, x => b.box(white, x, point(x / W + .5, 0)[1] - .12, 0, .29, .39, D))
  for (const t of sides) {
    const z = t * d / 2
    const arch = (u, h) => {
      const [x, y] = point(u, 0)
      return [x, y + h, z + t * 5.31]
    }
    seam(b, white, 24, u => arch(u, 1.18), .68)
    seam(b, pearl, 24, u => arch(u, -2.44), .52)
    for (let j = 0; j < 24; j++) {
      b.beam(white, arch(j / 24, -2.44), arch((j + .5) / 24, 1.18), .21)
      b.beam(white, arch((j + .5) / 24, 1.18), arch((j + 1) / 24, -2.44), .21)
    }
    for (const s of sides) {
      const a = [s * (w / 2 - 12.52), 1.26, z + t * .47]
      b.beam(white, a, arch(.5 + .4 * s, -2.44), 1.23).beam(white, a, arch(.5 + s * .28, -2.44), .93)
      b.ball(steel, ...a, 1.17, 8).box(cement, a[0], 0, a[2], 2.72, .74, 2.56)
    }
  }
  row(7, 13, x => b.box(ice, x, point(x / W + .5, 0)[1], 0, 2.94, .46, d - 1.81))
}

// Paris: concrete rotunda with an open centre and glass tubes to the satellites.
function rotunda(b, { w, d, h, accent }) {
  b.box(pearl, 0, h, 0, w + 2, .74, d + 2)
  b.at(0, h + .73, 0, 0, () => {
    const rim = (s, y, a, c, r, R) => b.turned(s, 0, y, 0, [[r, 0], [R, 0], [R, a], [r, a], [r, 0]], c, { flat: true })
    rim(cement, 0, 1.1, 40, 8, 21.3)
    for (let i = 0; i < 3; i++) {
      const y = 1.1 + 3.66 * i
      rim(tint, y, 2.32, 40, 8.44, 20.48)
      rim(cement, y + 2.32, 1.34, 40, 8, 21.41)
    }
    rim(white, 12.08, .53, 40, 7.72, 21.68)
    b.ring(40, () => {
      b.box(pearl, 0, .38, -20.59, .39, 11.74, .55)
      b.box(steel, 0, 12.61, -14.68, .16, .124, 13.42)
    })
    b.ring(7, () => {
      b.box(ice, 0, 12.6, -14.3, 2.12, .43, 9.41)
      b.box(accent, 0, 4.51, -21.15, 2.05, 5.8, .86)
      b.beam(ice, [0, .31, -8.24], [0, 9.38, 8.24], 1.87, 1.87, 8)
    })
    for (const s of sides) {
      b.beam(blue, [18.4 * s, 5.33, 0], [43 * s, 1.43, 0], 5.38, 5.38, 10)
      row(8, 2.54, x => b.tilt((31 + x) * s, 3.34 - .158 * x, 0, [0, 0, -s * 99], () => b.post(white, 0, -.12, 0, 2.83, 2.83, .24, 10)))
      b.post(cement, 43 * s, 0, 0, 9.54, 9.54, 1.21, 10)
      b.post(blue, 43 * s, 1.21, 0, 8.47, 8.69, 3.37, 10).post(pearl, 43 * s, 4.58, 0, 9.42, 8.1, 1.13, 10)
    }
  })
}

// Singapore: a glass torus dipping into the centre, with a triangular gridshell.
function jewel(b, { w, d, h }) {
  b.box(pearl, 0, h, 0, w + 6, 1.05, d + 5)
  b.at(0, h + 1.04, 0, 0, () => {
    const node = (u, v) => {
      const a = TAU * u, r = mix(3.21, 23.82, v)
      return [r * Math.sin(a), 1.15 + 13.35 * Math.sin(Math.PI * v) ** .68, r * Math.cos(a) * .85]
    }
    b.at(0, 0, 0, 0, () => b.post(tint, 0, 0, 0, 23.92, 23.91, 1.16, 32), [1, 1, .85])
    b.post(ice, 0, 1.16, 0, 3, 2.46, .93, 24)
    b.skin(pane(0x71b4be), 32, 10, node, { both: true })
    for (let i = 0; i < 32; i++) {
      seam(b, pearl, 10, v => node(i / 32, v), .13)
      for (let j = 0; j < 10; j++) {
        const p = node(i / 32, j / 10)
        b.beam(silver, p, node((i + 1) / 32, j / 10), .12)
        b.beam(white, p, node((i + 1) / 32, (j + 1) / 10), .082)
      }
    }
    b.pair(38, () => {
      b.box(blue, 0, 0, 0, 18, 3.14, 24).box(white, 0, 3.14, 0, 19.31, .81, 25.31)
      row(5, 4.52, z => b.tilt(0, 3.94, z, [-13, 0, 0], () => b.box(silver, 0, .16, 0, 17.22, .53, 3.83)))
      for (const t of sides) planting(b, 0, 0, t * 14, 18, 9)
    })
  })
}

// JFK: a pair of white shells spread from a deep central notch.
function gull(b, { w, d, h }) {
  const W = w + 9, D = d + 12
  const point = (u, v) => {
    const x = 2 * u - 1, z = 2 * v - 1, a = Math.abs(x)
    return [W / 2 * x, h + .47 + 12 * a ** 1.38 + z * z * (6 - 4 * a), D / 2 * z * (.82 + .28 * Math.sin(Math.PI * a))]
  }
  roof(b, white, 32, 12, point, .9, pearl)
  infill(b, w, d, h, (x, z) => point(.5 + x / W, .5 + z / D / (.82 + .28 * Math.sin(Math.PI * Math.abs(2 * x / W))))[1])
  for (const t of sides) {
    for (const s of sides) {
      const a = [w * .27 * s, .83, t * (d / 2 + .26)]
      b.taper(white, a[0], 0, a[2], 2.48, 2.43, 2.04, 1.95, 1.37)
      b.beam(white, a, point(.5 + s * .42, .5 + t * .41), 1.52).beam(white, a, point(.5 + s * .13, .5 + t * .41), 1.48)
    }
  }
  row(17, 1 / 16, u => seam(b, u === 0 ? ice : pearl, 12, v => point(.5 + u, v), u === 0 ? 1.44 : .22))
  for (const v of [0, 1]) seam(b, white, 32, u => point(u, v), .79)
}

// Dubai: stretched silver barrel with skylights and portholes along the flanks.
function barrel(b, { w, d, h, accent }) {
  const W = w + 8, D = d + 8
  const point = (u, v) => [W * (u - .5), h + .53 + 13.1 * Math.sin(v * Math.PI) ** .72 * (1 - .63 * (2 * u - 1) ** 4), D * (v - .5)]
  roof(b, silver, 24, 18, point, .63, bronze)
  infill(b, w, d, h, (x, z) => point(.5 + x / W, .5 + z / D)[1])
  row(25, 1 / 24, x => seam(b, white, 18, v => point(x + .5, v), .25))
  for (const t of sides) {
    row(11, W / 12, x => {
      const [a, y, z] = point(x / W + .5, .5 + t / 3)
      b.tilt(a, y - .06, z, [t * 35, 0, 0], () => b.at(0, 0, 0, 0, () => {
        b.post(white, 0, -.26, 0, 2.51, 2.51, .67, 12)
        b.post(tint, 0, .41, 0, 2.18, 1.79, .29, 12)
      }, [1.32, 1, .85]))
    })
    b.box(accent, 0, h - .84, t * (d / 2 + .37), w, .29, .19)
  }
  row(10, W / 12, x => {
    const [a, y] = point(x / W + .5, .5)
    b.taper(ice, a, y - .61, 0, 4.11, 6.29, 3.55, 5.73, 1.03)
  })
}

// Sydney: stepped concourse under sunshades, with a cable-stayed apron lookout.
function lookout(b, { w, d, h, accent }) {
  b.box(white, 0, h, 0, w + 5, 1.02, d + 5)
  b.at(-22, h + 1.02, 0, 0, () => {
    clerestory(b, 0, 0, 0, 58, 26, 4.21, tint)
    clerestory(b, -6, 4.75, 0, 39, 17, 2.74, blue)
    row(7, 7.91, x => {
      for (const t of sides) b.tilt(x, 4.59, t * 12.31, [t * -19, 0, 0], () => b.box(pearl, 0, 0, 0, 7.62, .43, 7.5))
    })
  })
  b.at(28, h + 1.01, 0, 0, () => {
    b.post(cement, 0, 0, 0, 3.73, 2.22, 14.2, 12)
    b.post(white, 0, 14.2, 0, 2.22, 5.07, 3.94, 12)
    gallery(b, 18.14, 5.13, 3.42, 6.39, steel, tint, 12, .25)
    b.post(pearl, 0, 21.56, 0, 6.81, 5.11, 1.18, 12)
    b.ring(4, () => {
      b.beam(steel, [0, 17.17, -3.76], [0, 0, -12.56], .16)
      b.box(accent, 0, 0, -12.56, 1.06, 1.76, 1.17)
    }, 45)
    antenna(b, 22.74, 6.2, .36, 5)
  })
}

// Haneda: tilted fan of folded plates and alternating slots of blue glass.
function fan(b, { w, d, h }) {
  const W = w + 6, D = d + 9
  b.box(pearl, 0, h, 0, w, .32, d)
  row(11, W / 11, (x, i) => {
    const height = 3.3 + 6.4 * Math.cos((i - 5) * Math.PI / 11), p = W / 11
    const point = (u, v) => [x + p * (u - .5), h + .31 + height * (1 - v ** 1.31) + (u < .6 ? u : 1 - u) * 2.8, D * (v - .5)]
    roof(b, white, 2, 8, point, .73)
    seam(b, silver, 8, v => point(.5, v), .31)
    for (const u of [0, 1]) seam(b, steel, 8, v => point(u, v), .17)
    b.taper(blue, x, h, -d / 2 + 1, p - .32, 2.42, p - .32, 2.42, height)
    b.box(silver, x - p / 2, h, -d / 2, .41, height, .72)
    if (i !== 5) for (const t of sides) b.beam(white, [x, 5.68, -d / 2 - .3], [x + t * p * .43, h + height, -D / 2 + .92], .39)
  })
  infill(b, w, d, h, (x, z) => h + .94 + 4.21 * (1 - (.5 + z / D) ** 1.31), false)
  b.box(blue, 0, h, 0, w - .09, 3.06, d - 16)
}

function concourse(b, { w, d, h }) {
  b.box(white, 0, h, 0, w + 3, 1.13, d + 5)
  row(3, 26, (x, i) => {
    const rise = i === 1 ? 6.71 : 3.8
    clerestory(b, x, h + 1.13, 0, 23.24, d - 6, rise, blue)
    b.taper(pearl, x, h + 1.52 + rise, 0, 24.44, d - 5, 18.51, d - 11.6, 1.86)
    row(4, 4.6, a => b.box(ice, x + a, h + 3.38 + rise, 0, 3.3, .15, d - 14))
  })
}

// ---- Catalogue -------------------------------------------------------------
// Only low obstacles go into the street map. In particular neither apron,
// passenger canopy, jetway nor wing should close the lanes beneath it.
function model(meta, mass, contacts, make) {
  return { ...meta, mass, contacts, build(b) {
    make(b)
    b.blocks(...contacts.filter(c => c[4] < 1.8).map(c => c.slice(0, 4)))
  } }
}

function airport(code, meta, [w, d, h], crown, top, [glass, accent, colour, trim], gate, sideOn, style) {
  const width = Math.max(108, w + 16), front = d / 2 + 62, back = d / 2 + 11.6, f = -d / 2
  const x = gate, z = f - (sideOn ? 29.45 : 35.3), turn = sideOn ? -90 : 180
  const stretch = [1, .9, 1.09][style], door = 13.48 * stretch
  const bridge = [sideOn ? x - door : x + 5.36, sideOn ? 24.09 : 35.3 - door]
  const vacant = [-x, 13.42], truckX = x + (sideOn ? 11.36 * stretch : -6.56), truckZ = z + (sideOn ? -6.53 : door)
  // Contacts are in the same frame as the mesh, including the quarter turn on a parallel stand.
  const parked = ([u, v, a, c, lo, hi]) => {
    const length = lo === 0 ? c : c * stretch // Axles stay round on all three variants.
    return sideOn ? [x + v * stretch, z - u, length, a, lo, hi] : [x - u, z - v * stretch, a, length, lo, hi]
  }
  const contacts = [
    [0, 0, w, d, 0, h], ...top.map(([u, v, a, c, rise]) => [u, v, a, c, h, h + rise]),
    ...[body, fin, noseGear, ...mainGear, ...sides.flatMap(k => [
      [k * 5.8, -2.94, 2.48, 3.12, .65, 3.19], [k * 8.74, 2.02, 13.78, 6.96, 3.1, 4.12],
    ])].map(parked),
    ...[bridge, vacant].flatMap(([a, len]) => [
      [a, f - len / 2, 3.24, len, 2.69, 5.88], [a, f - len + 2, 2.7, .77, 0, 2.69],
    ]),
    [-x - 3.38, f - 25.3, 10.77, 1.89, 0, 2.04],
    [truckX, truckZ, sideOn ? 2.29 : 9, sideOn ? 9 : 2.29, 0, 3.28],
  ]
  const tags = [...meta.tags, 'airport', 'terminal', 'airliner', 'jetway', 'apron']
  if (meta.at) {
    tags.push(code.toLowerCase(), 'international')
    meta.clear = [[0, (back - front) / 2, width, front + back]]
  }
  return model({ ...meta, tags, ahead:(front-back)/2 }, Math.round(w * d * h * 280), contacts, b => {
    const t = { w, d, h, glass, accent, code }
    pavement(b, width, front, back, x, sideOn, stretch)
    terminal(b, t)
    crown(b, t)
    b.pair(w / 2 - 2, () => b.at(0, 0, f - .36, 0, () => floodlights(b, h + 8.47)))
    b.at(x, 0, z, turn, () => jet(b, colour, trim, style, stretch), [1, 1, stretch])
    b.at(bridge[0], 0, f, 0, () => jetway(b, bridge[1], !sideOn, 'A' + (style + 1), accent))
    b.at(vacant[0], 0, f, 0, () => jetway(b, vacant[1], false, 'B' + (style + 2), accent))
    b.at(-x, 0, f - 25.3, 90, () => baggage(b, accent))
    b.at(truckX, 0, truckZ, (sideOn ? 180 : 90) + (style === 1 ? 0 : 180), () => service(b, accent, style === 1))
  })
}

// Approximate public terminal centres and bearings. These are compact
// architectural vignettes; the clear area stops at the edge of each model.
export const transport = {
  'bengaluru-airport': airport('BLR', {
    name: 'Kempegowda International Airport', tags: ['bengaluru', 'bangalore', 'devanahalli', 'terminal 2', 'garden'], where: ['karnataka', 'india'], at: [13.198, 77.711], turn: 180,
  }, [108, 34, 16], garden, [[0, 0, 118, 47, 1.68], [0, 0, 100, 22, 4.3]], [pane(0x537b76), petrol, paint(0x146563), orange], 30, true, 0),

  'delhi-airport': airport('DEL', {
    name: 'Indira Gandhi International Airport', tags: ['delhi', 'new delhi', 'igi', 'terminal 3'], where: ['delhi', 'india'], at: [28.556, 77.085], turn: 273,
  }, [120, 36, 14], crests, [[0, 0, 120, 36, 3.46]], [blue, orange, paint(0x582856), gold], -29, false, 1),

  'mumbai-airport': airport('BOM', {
    name: 'Chhatrapati Shivaji Maharaj International Airport', tags: ['mumbai', 'bombay', 'sahar', 'terminal 2'], where: ['maharashtra', 'india'], at: [19.099, 72.875], turn: 180,
  }, [96, 34, 17], petals, [[0, 0, 96, 48, 2.2]], [pane(0x466579), bronze, paint(0x91364c), paint(0xe4ae55)], 28, false, 2),

  'heathrow-airport': airport('LHR', {
    name: 'London Heathrow Airport', tags: ['heathrow', 'london', 'terminal 5'], where: ['england', 'uk', 'united kingdom'], at: [51.471, -.488], turn: 90,
  }, [112, 38, 15], bowstring, [[0, 0, 112, 38, 3.5], [0, 0, 73, 38, 8.85]], [pane(0x427794), paint(0x724b86), paint(0x334174), paint(0xd97783)], -26, true, 1),

  'charles-de-gaulle-airport': airport('CDG', {
    name: 'Paris Charles de Gaulle Airport', tags: ['paris', 'roissy', 'charles de gaulle', 'terminal 1'], where: ['france'], at: [49.014, 2.542], turn: 65,
  }, [106, 44, 13], rotunda, [[0, 0, 106, 44, .74], [0, 0, 36, 36, 13.34]], [tint, paint(0x235397), paint(0x36768b), paint(0xeb6860)], 28, false, 0),

  'changi-airport': airport('SIN', {
    name: 'Singapore Changi Airport', tags: ['changi', 'singapore', 'jewel', 'glass dome'], where: ['singapore'], at: [1.362, 103.991], turn: 20,
  }, [104, 42, 14], jewel, [[0, 0, 106, 44, 1.06], [0, 0, 37, 31, 13.1]], [pane(0x4a8791), petrol, paint(0x3e3484), paint(0x35bbac)], -27, false, 2),

  'jfk-airport': airport('JFK', {
    name: 'John F. Kennedy International Airport', tags: ['new york', 'queens', 'kennedy', 'terminal 5', 'flight center'], where: ['new york', 'usa', 'united states'], at: [40.645, -73.777], turn: 121,
  }, [104, 32, 13.6], gull, [[-34, 0, 36, 32, 8.12], [34, 0, 36, 32, 8.12]], [pane(0x6593a3), red, paint(0xa43933), paint(0x295a7d)], -25, true, 0),

  'dubai-airport': airport('DXB', {
    name: 'Dubai International Airport', tags: ['dubai', 'terminal 3', 'concourse'], where: ['uae', 'united arab emirates'], at: [25.245, 55.36], turn: 32,
  }, [122, 40, 13.5], barrel, [[0, 0, 122, 40, 6], [0, 0, 94, 24, 12.62]], [pane(0x345870), bronze, paint(0x4d3852), paint(0xeab569)], 31, true, 2),

  'sydney-airport': airport('SYD', {
    name: 'Sydney Kingsford Smith Airport', tags: ['sydney', 'mascot', 'kingsford smith', 'terminal 1'], where: ['new south wales', 'australia'], at: [-33.936, 151.167], turn: 105,
  }, [108, 34, 12.5], lookout, [[-22, 0, 58, 26, 6.26], [28, 0, 6.1, 6.1, 23.75]], [blue, paint(0x178793), paint(0x007e97), gold], 25, false, 1),

  'haneda-airport': airport('HND', {
    name: 'Tokyo Haneda Airport', tags: ['tokyo', 'haneda', 'tokyo international', 'terminal 3'], where: ['japan'], at: [35.545, 139.767], turn: 139,
  }, [104, 36, 13], fan, [[0, 0, 104, 36, 3.06], [0, -10.5, 76, 15, 7.72]], [pane(0x507595), paint(0x375795), paint(0x1f447c), paint(0x79c4d2)], -27, true, 1),

  'airport-terminal': airport('AIRPORT', {
    name: 'Airport terminal', tags: ['airport building', 'departure gate', 'arrivals', 'airfield', 'passenger plane'], where: [],
  }, [82, 28, 13], concourse, [[0, 0, 82, 28, 1.13], [0, 0, 76, 22, 6.42]], [blue, paint(0x176c98), paint(0x155796), gold], 24, false, 0),

  'airport-control-tower': model({
    name: 'Airport control tower', tags: ['air traffic control', 'atc', 'airfield', 'aerodrome', 'radar', 'airport'], where: [],
  }, 2430000, [[0, 0, 12.52, 12.52, 0, 5.8], [0, 0, 8.3, 8.3, 5.8, 21], [0, 0, 7.06, 7.06, 21, 36.88],
    [0, 0, 12.72, 12.72, 36.88, 42.42], [0, 0, 13.41, 13.41, 42.42, 48.5], [0, 0, 4.38, 4.38, 48.5, 53.55]], tower),

  'passenger-jet': model({
    name: 'Passenger jet', tags: ['airplane', 'aeroplane', 'airliner', 'aircraft', 'passenger plane', 'twin engine', 'landing gear', 'parked'], where: [],
  }, 46800, jetContacts, jet),

  'petrol-station': model({
    name: 'Petrol station', tags: ['gas station', 'filling station', 'petrol pump', 'fuel station', 'service station', 'gasoline', 'forecourt', 'convenience store'], where: [],
  }, 227000, [[0, 11, 16, 7.2, 0, 4.5], [13.5, -12, 1.98, .56, 0, 6.36], [-8.8, 7.8, .83, .67, 0, 2.21],
    [0, -2.2, 18.4, 13.8, 4.08, 4.9], ...islands.flatMap(([x, z, s]) => [
      [x, z, 4.66, 1.18, 0, .15], [x - 1.29 * s, z, .45, .48, .15, 4.08], [x + .32 * s, z, 1.13, .61, .15, 2.37],
    ])], station),

  'petrol-pump': model({
    name: 'Petrol pump', tags: ['fuel dispenser', 'gas pump', 'petrol dispenser', 'gasoline', 'diesel', 'fuel pump', 'nozzle', 'hose'], where: [],
  }, 285, [[0, 0, 1, .56, 0, 1.87], [0, 0, 1.17, .71, 1.87, 2.22], ...sides.map(s => [.61 * s, 0, .24, .22, 1.14, 1.65])], dispenser),

  'petrol-canopy': model({
    name: 'Petrol pump canopy', tags: ['fuel station', 'gas station', 'filling station', 'petrol pump', 'gas pump', 'fuel dispenser', 'forecourt'], where: [],
  }, 8400, [[0, 0, 3.9, 1.18, 0, .15], [0, 0, 1.13, .61, .15, 2.37], ...sides.map(s => [s * 1.48, 0, .45, .48, .15, 4.08]),
    [0, 0, 7.8, 4.8, 4.08, 4.9]], smallCanopy),
}
