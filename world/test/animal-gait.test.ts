import { expect, it } from 'vitest'
import { ANIMALS, animal, B, type Rig } from '../src/meshes/animals'
import { newAct, pose } from '../src/meshes/animals/moves'
import { WIDE } from '../src/meshes/animals/skin'
import { motion } from '../src/meshes/animals/motion'

const sample = (rig: Rig, stride: number, tuck = 0) => {
  const step = rig.high * (rig.kind === 'bird' ? 0.95 : 1.12), size = 1.7
  const row = new Float32Array(WIDE * 4)
  pose(row, 0, rig, { ...newAct(), size, step, stride, walk: 1 - tuck, z: -size * step * stride, tuck, open: tuck })
  return row
}

for (const id of ANIMALS) it(`${id}: additive poses replay exactly across cycle boundaries`, () => {
  const { rig } = animal(id)
  const sample = (t: number, phase: number) => {
    const a = { ...newAct(), stride: phase, step: rig.high, walk: .82, open: rig.span ? .45 : 0, hand: .23, flap: -.34 }
    motion[id](a,t,.8,phase,rig.high,false)
    const out = new Float32Array(WIDE * 4)
    pose(out,0,rig,a)
    return out
  }
  const baseline = sample(.25,.36), last = new Float32Array(WIDE * 4)
  let worst = 0
  for (let i=0;i<=240;i++) {
    const t = i/120, row = sample(t,t%1)
    if (i) for (let j = 0; j < row.length; j++) worst = Math.max(worst,Math.abs(row[j]-last[j]))
    last.set(row)
  }
  expect(worst).toBeLessThan(.35)
  expect(sample(.25,.36)).toEqual(baseline)
  const left = sample(2,1-1e-7), right = sample(2,0)
  expect(left.every((x,j)=>Math.abs(x-right[j]) < .0001)).toBe(true)
})

it('keeps the rolling hock continuous when the cat starts to fold its legs', () => {
  const {rig} = animal('cat')
  const standing = sample(rig,.16), tucking = sample(rig,.16,1e-6)
  for (const i of [2,3]) {
    const foot = 12*(B.legs+i*3+2)
    expect(Math.abs(standing[foot+6])).toBeGreaterThan(.1)
    for (let j=0;j<12;j++) expect(Math.abs(standing[foot+j]-tucking[foot+j])).toBeLessThan(.0001)
  }
})

it('keeps mirrored wing pivots paired throughout takeoff and landing', () => {
  for (const id of ANIMALS) {
    const {rig} = animal(id)
    if (!rig.span) continue
    const row = new Float32Array(WIDE*4)
    for (let i = 0; i <= 32; i++) {
      const open = i/32
      pose(row,0,rig,{...newAct(),open,flap:.8*Math.sin(i),hand:-.29,tuck:open})
      for (const b of [B.armR,B.foldR,B.handR]) {
        const k = b*12
        for (let j = 0; j < 12; j++) {
          const sign = (j < 4) !== (j%4 === 0) ? -1 : 1
          expect(Math.abs(row[k+j]-sign*row[k+12+j]),`${id} joint ${b}`).toBeLessThan(.000001)
        }
      }
    }
  }
})

for (const id of ANIMALS) it(`${id}: finite transforms, smooth contact and retraction`, () => {
  const { rig } = animal(id)
  for (const phase of [0, 0.12, 0.25, 0.39, 0.5, 0.62, 0.64, 0.75, 0.89, 1]) {
    const l = sample(rig, phase - 1e-6), r = sample(rig, phase + 1e-6)
    expect(l.every((v, i) => Math.abs(v - r[i]) < 0.003)).toBe(true)
  }
  if (rig.kind === 'bird') {
    const a = sample(rig, 0, 0.499999), b = sample(rig, 0, 0.500001)
    expect(a.every((v, i) => Math.abs(v - b[i]) < 0.003)).toBe(true)
  }
  for (const [i, leg] of rig.legs.entries()) {
    const o = 12 * (B.legs + i * 3 + 2), [y, z] = leg.at[3]
    const offset = rig.kind === 'bird' ? 0 : [0.25, 0.75, 0, 0.5][i]
    const sole = (phase: number) => {
      const m = sample(rig, phase - offset)
      expect(m[o + 5] * y + m[o + 6] * z + m[o + 7]).toBeCloseTo(0, 5)
      return m[o + 9] * y + m[o + 10] * z + m[o + 11]
    }
    expect(sole(0.06)).toBeCloseTo(sole(0.56), 5)
  }
})
