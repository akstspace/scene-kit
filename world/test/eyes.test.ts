import { it, expect } from 'vitest'
import { ARCS, blinkAt, EYES, IRIDES } from '../src/people/eyes'
import { compose, HEADS } from '../src/people/wardrobe'
import { fit } from '../src/people/props'
import contours from '../src/textures/portrait/contours.json'
const panels = import.meta.glob('../src/textures/portrait/detail/*.webp')
const lids = import.meta.glob('../src/textures/portrait/lids/*.webp')
const smiles = import.meta.glob('../src/textures/portrait/smile/*.webp')
const portraits = import.meta.glob('../src/textures/portrait/albedo/*.webp')

it('registers a dental arch per head, including the three shared scalp variants', () => {
  expect(Object.keys(smiles).sort()).toEqual(Object.keys(HEADS).map(id => `../src/textures/portrait/smile/${id}.webp`).sort())
  expect(Object.keys(portraits).sort()).toEqual(Object.keys(HEADS).map(id => `../src/textures/portrait/albedo/${id}.webp`).sort())
})

it('keeps iris colour independent of the shared lid charts', () => {
  expect(Object.keys(IRIDES).sort()).toEqual(Object.keys(HEADS).sort())
  for (const [head, { pic }] of Object.entries(HEADS)) {
    const [r, g, b, warmth] = IRIDES[head]
    expect([r,g,b].every(v => v > 0 && v < 1.5), head).toBe(true)
    expect(warmth >= 0 && warmth < .5, head).toBe(true)
    if (head !== pic) expect(IRIDES[head]).not.toEqual(IRIDES[pic])
  }
  for (const id of ['man-coat','woman-denim']) {
    const [r,g,b] = IRIDES[id]
    expect(r < g && g < b).toBe(true)
  }
})

it('automatic blinks close fully at every delivery rate and reopen more slowly', () => {
  for (const fps of [24, 25, 30, 48, 60]) for (let offset = 0; offset < 1; offset += .05) {
    const values = Array.from({ length: fps }, (_, i) => blinkAt((i + offset) / fps - .31))
    expect(values).toContain(1)
    expect(values[0]).toBe(0)
    expect(values.at(-1)).toBe(0)
  }
  expect(blinkAt(-.05)).toBeLessThan(blinkAt(.043 + .05))
})

it('registers detail and non-symmetric relief to the same identity across wardrobe changes', () => {
  for (const [head, { pic }] of Object.entries(HEADS)) {
    for (const wear of ['man-casual','woman-dress']) expect(compose({ head, wear }).portrait).toBe(pic)
    const grid = (contours as Record<string, number[][]>)[pic]
    expect(grid.length).toBe(45)
    expect(grid.every(row => row.length === 35 && row.every(v => Number.isInteger(v) && Math.abs(v) <= 26))).toBe(true)
    expect(grid.some(row => row[8] !== row[26])).toBe(true)
    expect(panels[`../src/textures/portrait/detail/${pic}.webp`]).toBeTypeOf('function')
    expect(lids[`../src/textures/portrait/lids/${pic}.webp`]).toBeTypeOf('function')
  }
})

it('provides paired eyelids and iris measurements for every source chart', () => {
  const charts = new Set(Object.values(HEADS).map(h => h.pic))
  expect(new Set(Object.keys(EYES))).toEqual(charts)
  expect(new Set(Object.keys(ARCS))).toEqual(charts)
  for (const id of charts) {
    const [curve, bias, left, right] = ARCS[id]
    expect(Math.abs(curve)).toBeLessThan(.5)
    expect(Math.abs(bias)).toBeLessThan(.5)
    for (const row of [left,right]) expect(row > 1 && row < 63).toBe(true)
    const [half, upper, lower, tilt, crease, radius, drop, dilation] = EYES[id]
    expect(half).toBeGreaterThan(radius * 2)
    expect(upper + lower).toBeLessThan(radius * 2)
    expect(upper + lower - Math.abs(tilt) - drop).toBeGreaterThan(3)
    expect(crease + upper).toBeLessThan(12)
    expect(dilation).toBeGreaterThan(0)
    expect(dilation).toBeLessThanOrEqual(1)
  }
})

it('rests the headphone cups at ear height and the padded band on the crown', () => {
  for (const head in HEADS) {
    if (HEADS[head].hat) continue
    const b = compose({ head, wear: 'man-shirt', face: 3 }), { m } = fit('phones', b)
    expect(m[7] - .42*m[5]).toBeCloseTo(b.ear?.[0] ?? b.face[3] - .022, 5)
    expect(Math.abs(m[7] + (1.27 - .069)*m[5] - b.face[1])).toBeLessThan(.005)
  }
})
