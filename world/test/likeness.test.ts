import { expect, it } from 'vitest'
import { expressionFit, FITS, levels, LIP_CORNERS, outlineOffset, RESIDUALS, SMILES } from '../src/people/likeness'
import { fittedEyes } from '../src/people/eyes'
import { CLOTHES, compose, HEADS } from '../src/people/wardrobe'

it('gives each registered identity its own calibrated proportions, including shared charts', () => {
  expect(Object.keys(FITS).sort()).toEqual(Object.keys(HEADS).sort())
  const fits = Object.values(FITS)
  expect(new Set(fits.map(f => f.join(','))).size).toBe(fits.length)
  for (const f of fits) {
    expect(f).toHaveLength(11)
    expect(f.every(Number.isFinite)).toBe(true)
  }
})

it('passes smoothly through the jaw samples without overshooting a narrow chin', () => {
  for (const [head, fit] of Object.entries(FITS)) {
    const offset = (y: number) => outlineOffset(head, y)
    const eps = 1e-7
    expect(offset(-1)).toBe(fit[5])
    expect(offset(2)).toBe(fit[10])
    for (const [i, y] of levels.entries()) {
      expect(offset(y), head).toBeCloseTo(fit[i+5], 8)
      const left = (offset(y)-offset(y-eps))/eps, right = (offset(y+eps)-offset(y))/eps
      expect(Math.abs(left-right), head).toBeLessThan(.02)
      if (!i) continue
      const start = levels[i-1], a = fit[i+4], b = fit[i+5]
      const range = Array.from({ length: 31 }, (_, j) => offset(start+(y-start)*(j+1)/32))
      expect(range.every(v => v >= Math.min(a,b) && v <= Math.max(a,b)), head).toBe(true)
    }
  }
})

it('keeps individual dental arches, corner leads and lid openings within the fitted face', () => {
  for (const table of [RESIDUALS, SMILES, LIP_CORNERS]) {
    expect(Object.keys(table).sort()).toEqual(Object.keys(HEADS).sort())
    expect(Object.values(table).flat().every(Number.isFinite)).toBe(true)
  }
  const smiles = Object.values(SMILES)
  expect(new Set(smiles.map(s => s.join(','))).size).toBe(smiles.length)
  expect(smiles.some(s => s[2] > 0) && smiles.some(s => s[2] < 0)).toBe(true)
  for (const [head, spec] of Object.entries(HEADS)) {
    const [arch, drop, bias, spread, lift, upper, restraint] = SMILES[head]
    expect(arch*.82 > 40 && arch*.82 < 51 && drop > 0 && drop < 4).toBe(true)
    expect(lift-Math.abs(bias) > upper && spread > 0).toBe(true)
    expect(restraint > 0 && restraint < .6).toBe(true)
    const [, top, bottom, , , radius] = fittedEyes(spec.pic, head)
    expect(top+bottom < radius*2 && bottom > 2.5).toBe(true)
  }
})

it.each(Object.keys(HEADS))('%s preserves fitted landmark spacing through clothing and kin changes', head => {
  for (const face of [0, 37]) {
    const relative = (wear: string) => {
      const body = compose({ head, wear, face })
      expect(body.identity).toBe(head)
      expect(body.portrait).toBe(HEADS[head].pic)
      const [x, crown, brow, eye, nose, lip, chin] = body.face
      expect(crown > brow && brow > eye && eye > nose && nose > lip && lip > chin).toBe(true)
      const { jaw, smile, rim } = expressionFit(head, body.face)
      expect(rim[0]).toBe(LIP_CORNERS[head][0])
      expect(0 < rim[1] && rim[1] < rim[0] && rim[0] < rim[2] && rim[2] < 16).toBe(true)
      expect(rim[3] >= 0 && rim[3] < .0035).toBe(true)
      expect(jaw[0]).toBe(lip)
      expect(jaw[1]/(2*x)).toBeCloseTo(SMILES[head][0]/61, 8)
      return [x, crown-chin, brow-chin, eye-chin, nose-chin, lip-chin, ...jaw.slice(1), ...smile, ...rim].map(v => Math.round(v*1e6))
    }
    const baseline = relative(HEADS[head].pic)
    for (const wear of Object.keys(CLOTHES)) expect(relative(wear), wear).toEqual(baseline)
  }
})
