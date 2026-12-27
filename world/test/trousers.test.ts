import { expect, it } from 'vitest'
import { Rig, newAct, pose } from '../src/people/pose'
import { BONES, bonesAt, handScale, partOf, shape, triangles, trouserColumn, type Part } from '../src/people/shape'
import { Steps } from '../src/people/steps'
import { CLOTHES, compose } from '../src/people/wardrobe'

const seat = partOf('torso'), legs = [partOf('legR'),partOf('legL')]
const bottom = seat.at + (seat.rows-1)*seat.cols

for (const level of ['near','mid','far'] as const) it(`${level}: preserves the same outer edges on seat and thighs`, () => {
  const kept = new Set(triangles(level)), columns = new Set<number>()
  for (const [side,leg] of legs.entries()) {
    for (let c=0;c<leg.cols;c++) if (kept.has(leg.at+c)) {
      const col = trouserColumn(side,c)
      if (col < 0) expect(kept.has(legs[1-side].at + leg.cols-1-c)).toBe(true)
      else columns.add(col)
    }
  }
  expect(columns.has(0) && columns.has(32) && columns.has(64)).toBe(true)
  for (let c=0;c<seat.cols;c++) expect(columns.has(c)).toBe(kept.has(bottom+c))
})

it('limits the palm breadth without changing the length of the fingers', () => {
  for (const wear of Object.keys(CLOTHES)) {
    for (const hand of compose({head:'man-shirt',wear}).hands) {
      const breadth = handScale(hand)*.085
      expect(breadth).toBeLessThanOrEqual(hand[5]*.47+1e-8)
      expect(breadth).toBeGreaterThan(hand[5]*.31)
    }
  }
})

for (const wear of ['man-shirt','woman-jogger','man-tourist','rain-f']) it(`${wear}: stays sewn through a stride, sitting and cycling`, () => {
  const body = compose({head:'woman-denim',wear}), rig = new Rig(body), steps = new Steps(rig.half,rig.ahead)
  expect(body.skirt).toBeFalsy()
  const bones = new Float32Array(12*BONES.length), { position,normal,weight } = shape(body)
  function skin(p: Part, start: number, col: number) {
    const j = start+col, xyz = [0,0,0]
    bonesAt(p,col).forEach((b,k) => {
      for (let row=0; row<3; row++) {
        const o = 12*b + row*4
        xyz[row] += weight[4*j+k]*(bones[o]*position[3*j]+bones[o+1]*position[3*j+1]+bones[o+2]*position[3*j+2]+bones[o+3])
      }
    })
    return xyz
  }
  steps.reset(0,0,0)
  let gap = 0, crease = 0
  for (let i=0;i<60;i++) {
    const t=i/30, z=-Math.min(t,1)*1.3, v=t<1?1.3:0
    steps.update(1/30,0,z,0,0,-v)
    const act = {...newAct(),sit: i>=30 && i<45 ? 1 : 0, ride: i>=45 ? 1 : 0,crank:t*12}
    pose(bones,0,rig,steps,act,0,z,0,v,1,t)
    for (const [side,leg] of legs.entries()) for (let c=0;c<leg.cols;c++) {
      const col = trouserColumn(side,c), other = col<0 ? legs[1-side] : seat
      const start = col<0 ? other.at : bottom, target = col<0 ? leg.cols-1-c : col
      const a = skin(leg,leg.at,c), b = skin(other,start,target)
      for (let k=0;k<3;k++) {
        gap = Math.max(gap, Math.abs(a[k]-b[k]))
        crease = Math.max(crease, Math.abs(normal[3*(leg.at+c)+k]-normal[3*(start+target)+k]))
      }
    }
  }
  expect(gap).toBeLessThan(.000001)
  expect(crease).toBeLessThan(.000001)
})
