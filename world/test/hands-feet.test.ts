import { expect, it } from 'vitest'
import { DataUtils, Matrix4, Vector3 } from 'three'
import { FIRST, HAND_BONES, META, hand, handGeometry, pose } from '../src/body/hand'
import { HANDS, prepareHands, HAND_WIDE, POSES } from '../src/people/hands'
import { partOf, shape, type Body } from '../src/people/shape'
import data from '../src/textures/people.json'

it('opens the fingers for a wave and keeps them ordered through a grasp', () => {
  const bones = Array.from({ length: HAND_BONES }, () => new Matrix4())
  const span = (p: typeof HANDS[keyof typeof HANDS]) => {
    pose(bones, p)
    // Measured landmarks in the hand photograph, in skeleton order.
    const tips = [[211, 446, -9], [482, 79, -1.5], [628, 18, 0], [778, 87, -1.2], [908, 230, -3.8]].map(([x, z, y], i) =>
      new Vector3((x - 640) / 5.2, y, (z - 985) / 5.2).multiplyScalar(.001).applyMatrix4(bones[i ? FIRST + 6 * (i - 1) + 5 : META + 4]))
    for (let i = 2; i < tips.length; i++) expect(tips[i].x - tips[i - 1].x).toBeGreaterThan(.015)
    if (p === HANDS.grip) expect(tips[0].distanceTo(tips[2])).toBeLessThan(.036)
    return tips[4].x - tips[1].x
  }
  expect(span(HANDS.open)).toBeGreaterThan(span(HANDS.hang) + .015)
  expect(span(HANDS.grip)).toBeLessThan(span(HANDS.half))
})

it('keeps a wrist overlap at each hand resolution', async () => {
  const h = await prepareHands()
  for (const index of [h.near, h.mid, h.far]) {
    const ids = new Set(index)
    for (let k = 0; k < POSES; k++) {
      const read = (i: number, axis: number) => DataUtils.fromHalfFloat(h.data[(2 * k * HAND_WIDE * h.rows + i) * 4 + axis])
      const edge = [...ids].filter(i => read(i, 2) > .020)
      expect(edge.length).toBeGreaterThanOrEqual(3)
      expect(Math.max(...edge.map(i => Math.hypot(read(i, 0), read(i, 1))))).toBeLessThan(.025)
    }
  }
})

it('keeps five separate curved nail plates on the close hand only', async () => {
  const h = await prepareHands()
  expect(h.mid.some(i => h.nail[i])).toBe(false)
  expect(h.far.some(i => h.nail[i])).toBe(false)
  const links = new Map<number, Set<number>>()
  for (let t = 0; t < h.near.length; t += 3) {
    const tri = h.near.subarray(t, t + 3)
    if (!tri.some(i => h.nail[i])) continue
    expect(tri.every(i => h.nail[i])).toBe(true)
    for (const i of tri) {
      if (!links.has(i)) links.set(i, new Set())
      for (const j of tri) links.get(i)!.add(j)
    }
  }
  let count = 0
  for (const start of links.keys()) {
    const plate = new Set([start])
    for (const i of plate) {
      for (const j of links.get(i)!) plate.add(j)
      links.delete(i)
    }
    expect(plate.size).toBeGreaterThan(50)
    count++
  }
  expect(count).toBe(5)
})

it('matches the bare forearm ellipse across the visible wrist in every pose', async () => {
  const h = await prepareHands(), verts = new Set(h.near)
  for (let k = 0; k < POSES; k++) {
    let samples = 0, deviation = 0, axial = 0
    for (const i of verts) {
      const o = 4*(2*k*HAND_WIDE*h.rows + i)
      if (Math.abs(DataUtils.fromHalfFloat(h.data[o+2])) > .002) continue
      const x = DataUtils.fromHalfFloat(h.data[o]), y = DataUtils.fromHalfFloat(h.data[o+1])
      deviation = Math.max(deviation,Math.abs(Math.hypot(x/.028,y/.0215)-1))
      axial = Math.max(axial,Math.abs(DataUtils.fromHalfFloat(h.data[o+4*HAND_WIDE*h.rows+2])))
      samples++
    }
    expect(samples).toBeGreaterThan(30)
    expect(deviation).toBeLessThan(.02)
    expect(axial).toBeLessThan(.03)
  }
})

it('supports the thumb base and finger pads without fusing adjacent fingertips', () => {
  expect(hand(-25,-27,-35)).toBeLessThan(-1)
  expect(hand(-30,-10,-161)).toBeLessThan(0)
  expect(hand(-17,0,-160)).toBeGreaterThan(1)
  const g = handGeometry(1), { skinWeight, skinIndex, position, look } = g.attributes
  expect(skinIndex.array.every(i => i < HAND_BONES)).toBe(true)
  let worst = 0, nails = 0, maxLift = 0
  for (let i = 0; i < position.count; i++) {
    worst = Math.max(worst, Math.abs(skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i) - 1))
    if (look.getY(i)) {
      nails++
      maxLift = Math.max(maxLift, hand(position.getX(i)*1000, position.getY(i)*1000, position.getZ(i)*1000))
    }
  }
  expect(worst).toBeLessThan(1e-6)
  expect(nails).toBeGreaterThan(250)
  expect(maxLift).toBeLessThan(.65)
})

it('grounds both the heel and forefoot on each shoe', () => {
  for (const body of Object.values(data)) {
    const { position, weight } = shape(body as unknown as Body)
    for (const side of ['R', 'L'] as const) {
      const p = partOf('shoe' + side)
      const rows = Array.from({ length: p.rows }, (_, r) => p.at + r * p.cols)
      const sole = rows.map(i => position[3 * i + 1])
      expect(Math.min(...sole)).toBeGreaterThanOrEqual(0)
      expect(sole.filter((h, i) => h === 0 && i < p.rows * .4).length).toBeGreaterThanOrEqual(2)
      expect(sole.filter((h, i) => h === 0 && i > p.rows * .5).length).toBeGreaterThanOrEqual(2)
      expect(sole.at(-1)).toBeGreaterThan(.004)
      // The collar rises smoothly from the back of the heel. A second dip
      // here creates a conspicuous spike in side views.
      const heel = rows.slice(1,6).map(i => position[3*(i+(p.cols-1)/2)+1])
      for (let r=1;r<heel.length;r++) {
        expect(heel[r]-heel[r-1]).toBeGreaterThan(-.001)
        expect(heel[r]-heel[r-1]).toBeLessThan(.015)
      }
      // Reproduce the planted toe and rising heel transforms from the walking rig.
      const [, y, z] = body.joints[side === 'R' ? 'ballR' : 'ballL']
      const rolled = rows.map((i, r) => sole[r] + weight[i * 4 + 1] * ((position[3 * i + 2] - z) * Math.sin(.45) + (sole[r] - y) * (Math.cos(.45) - 1)))
      expect(Math.abs(Math.min(...rolled))).toBeLessThan(.003)
    }
  }
})
