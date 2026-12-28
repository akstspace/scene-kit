import { expect, it } from 'vitest'
import { newAct, pose, Rig } from '../src/people/pose'
import { BONES, CARD_ROWS, CHIN_ROW, HEAD, HEAD_ROWS, headRows, partOf, ROOTS, shape } from '../src/people/shape'
import { Steps } from '../src/people/steps'
import { compose, HEADS } from '../src/people/wardrobe'

const grid = partOf('head')
const offset = (row: number, col: number) => 3 * (grid.at + row * grid.cols + (grid.cols - 1) / 2 + col)

it.each(['man-coat', 'man-tourist', 'man-worker'])('%s keeps a full forehead under the peak', head => {
  const body = compose({ head, wear: 'man-casual' })
  const rows = headRows(body), brow = HEAD.up, [, underside] = body.brim!
  expect(rows[brow]).toBeCloseTo(body.face[2], 6)
  const skin = rows.findIndex(y => y < underside)
  const { position } = shape(body)
  // Compare the same column at the outer brow and just under the hat.
  const width = (row: number) => position[offset(row, 23)]
  expect(Math.abs(width(skin) - width(brow))).toBeLessThan(.006)
  expect(position[offset(skin, 0) + 2] - position[offset(skin - 1, 0) + 2]).toBeGreaterThan(.015)
})

it.each(['woman-elder', 'woman-blazer'])('%s carries curl volume over the crown', head => {
  const { position } = shape(compose({ head, wear: 'woman-jogger' }))
  // About 13 mm below the very top, still rounded in three-quarter view.
  expect(position[offset(5, 27)]).toBeGreaterThan(.034)
})

it('grows locks on every exposed crown, including white hair, without covering the eyes', () => {
  const hair = partOf('hair')
  for (const head in HEADS) {
    const body = compose({ head, wear: 'woman-jogger' }), { position } = shape(body)
    let active = 0, front = 0, highest = 0
    for (const [k,[u,v]] of ROOTS.entries()) {
      const i = 3*(hair.at + k*CARD_ROWS*2)
      if (position[i] === position[i+3] && position[i+1] === position[i+4] && position[i+2] === position[i+5]) continue
      active++
      if (Math.abs(u-.5) < .20) {
        front++
        expect(v,head).toBeLessThan(.34)
        expect(position[i+1],head).toBeGreaterThan(body.face[3])
      }
      for (let j=i+1; j<i+6*CARD_ROWS; j+=3) highest = Math.max(highest,position[j])
    }
    if (!body.hair || body.hair.style === 'none') expect(active,head).toBe(0)
    else {
      expect(active,head).toBeGreaterThan(220)
      expect(front,head).toBeGreaterThan(40)
      expect(highest-body.face[1],head).toBeLessThan(.009)
    }
  }
})

it.each(['rain','puffer','man-casual'])('%s keeps the side of the jaw moving above the collar', wear => {
  const body = compose({ head:'man-casual', wear }), { position,weight } = shape(body)
  const chin = grid.rows - (HEAD_ROWS - CHIN_ROW)
  for (const c of [8,grid.cols-9]) {
    const at = (r:number) => grid.at+(chin+r)*grid.cols+c
    const share = (r:number) => weight[4*at(r)+1]
    expect(share(-6)).toBeGreaterThan(.62)
    expect(share(5)).toBeLessThan(.03)
    for (let r=-6;r<5;r++) {
      expect(share(r+1)).toBeLessThanOrEqual(share(r))
      const dx = position[3*at(r+1)]-position[3*at(r)]
      const dy = position[3*at(r)+1]-position[3*at(r+1)+1]
      expect(dy).toBeGreaterThan(0)
      expect(Math.abs(dx/dy)).toBeLessThan(.85)
    }
  }
})

it.each([
  ['man-coat', 'coat'], ['man-kurta', 'puffer'], ['beard', 'puffer'], ['man-worker', 'rain'], ['woman-hijab', 'abaya'],
])('%s turns inside %s without stretching the jaw or pulling the neck base', (head, wear) => {
  const body = compose({ head, wear }), rig = new Rig(body), steps = new Steps(rig.half, rig.ahead)
  const { position, weight } = shape(body), matrix = new Float32Array(12 * BONES.length)
  const chin = grid.rows - (HEAD_ROWS - CHIN_ROW), centre = (grid.cols - 1) / 2
  steps.reset(0, 0, 0, 0)
  for (const look of [-.65, .65]) {
    pose(matrix, 0, rig, steps, { ...newAct(), look, nod: .085 }, 0, 0, 0, 0, 1, .4)
    let stretch = 0
    for (let col = 0; col < grid.cols; col++) {
      const previous = [0, 0, 0]
      for (let row = chin - 14; row < grid.rows; row++) {
        const i = grid.at + row * grid.cols + col, j = 3 * i
        // Use the rounded weight the vertex shader receives.
        const w = Math.round(255 * weight[4 * i + 1]) / 255
        if (row === chin - 14 && Math.abs(col - centre) < 13) expect(w).toBe(1)
        if (row === grid.rows - 1) expect(w).toBe(0)
        let rest = 0, posed = 0
        for (let axis = 0; axis < 3; axis++) {
          const apply = (bone: number) => {
            const k = bone * 12 + axis * 4
            return matrix[k] * position[j] + matrix[k + 1] * position[j + 1] + matrix[k + 2] * position[j + 2] + matrix[k + 3]
          }
          const v = (1 - w) * apply(grid.bones[0]) + w * apply(grid.bones[1])
          rest += (position[j + axis] - position[j + axis - grid.cols * 3]) ** 2
          posed += (v - previous[axis]) ** 2
          previous[axis] = v
        }
        if (row > chin - 14) stretch = Math.max(stretch, Math.sqrt(posed / Math.max(.0005 ** 2, rest)))
      }
    }
    expect(stretch).toBeLessThan(2.85)
  }
})

it.each(['woman-dress', 'woman-jogger', 'woman-sari'])('%s ties the bun into the finished scalp across kin variants', head => {
  const knot = partOf('knot')
  for (const face of [0, 6, 73]) {
    const body = compose({ head, wear: 'woman-jogger', face })
    const { position, weight } = shape(body)
    const i = knot.at + (knot.rows * knot.cols - 1) / 2
    const rear = (r: number) => 3 * (grid.at + r * grid.cols)
    const y = position[3*i+1]
    let r = 1
    while (r < grid.rows - 1 && position[rear(r)+1] > y) r++
    const a = rear(r-1), b = rear(r), t = (y-position[a+1])/(position[b+1]-position[a+1])
    const scalp = position[a+2]*(1-t) + position[b+2]*t
    expect(scalp - position[3*i+2]).toBeGreaterThan(.007)
    expect(weight[i*4+1]).toBe(1)
    expect(position[3*(i + (knot.cols-1)/2)+2] - scalp).toBeGreaterThan(.018)
  }
})

it('rounds the exposed rear skull through the former helmet edge', () => {
  const body = compose({ head: 'beard', wear: 'man-casual' })
  const { position } = shape(body)
  const rear = (r: number) => offset(r, -(grid.cols - 1) / 2)
  for (let r = HEAD.up; r < grid.rows - 1; r++) {
    const a = rear(r), b = rear(r + 1)
    if (position[b + 1] < body.face[5]) break
    expect(Math.abs(position[a + 2] - position[b + 2])).toBeLessThan(.55 * (position[a + 1] - position[b + 1]))
  }
})

it.each(['beard', 'man-worker'])('%s turns under the jaw before reaching the collar', head => {
  const { position } = shape(compose({ head, wear: 'man-casual' }))
  const chin = grid.rows - (HEAD_ROWS - CHIN_ROW)
  const front = (r: number) => position[offset(r, 0) + 2]
  expect(front(chin + 3) - front(chin)).toBeGreaterThan(.038)
  expect(front(chin + 6) - front(chin + 3)).toBeLessThan(.018)
})

it.each(['man-hoodie','woman-elder','man-casual','beard'])('%s keeps the front of the jaw with the chin through turns', head => {
  const { weight } = shape(compose({ head, wear: 'man-casual', face: 2 }))
  const chin = grid.rows - (HEAD_ROWS - CHIN_ROW)
  const w = (r: number) => weight[offset(r, 0) / 3 * 4 + 1]
  expect(w(chin - 1)).toBe(1)
  expect(w(chin)).toBeGreaterThan(.9)
  expect(w(chin + 3)).toBeLessThan(w(chin))
  expect(w(grid.rows - 1)).toBe(0)
})

it('keeps the rear rim of a crew neck near shoulder height', () => {
  const body = compose({ head: 'woman-denim', wear: 'woman-jogger' })
  const { position } = shape(body), torso = partOf('torso')
  const rim = (c: number) => position[3 * (torso.at + 2 * torso.cols + c) + 1]
  expect(rim(0) - rim((torso.cols - 1) / 4)).toBeLessThan(.01)
})

it.each(['beard','man-hoodie','man-casual'])('%s keeps the back of the open shirt against the yoke', head => {
  const { position } = shape(compose({ head, wear: 'man-casual' }))
  const torso = partOf('torso')
  const rear = (r: number) => 3 * (torso.at + r * torso.cols)
  const [a,b] = [rear(2),rear(5)]
  for (const i of [rear(3),rear(4)]) {
    const t = (position[i+1] - position[a+1]) / (position[b+1] - position[a+1])
    const line = (1-t) * position[a+2] + t * position[b+2]
    expect(line - position[i+2]).toBeLessThan(.00201)
  }
})

it.each(['abaya','rain-f','puffer-f'])('keeps the wrap outside the raised %s collar', wear => {
  const { position } = shape(compose({ head:'woman-hijab', wear }))
  const wrap = partOf('wrap'), torso = partOf('torso'), stride = 3 * wrap.cols
  for (let c = 0; c < wrap.cols - 1; c++) {
    // Interpolate the outer collar ring to the same angle as this wrap column.
    const u = c / (wrap.cols - 1), f = (2 * u - 1) * Math.PI
    const x = u * (torso.cols - 1), col = Math.floor(x), t = x - col
    const offset = 3 * (torso.at + 2 * torso.cols + col)
    const rim = (axis: number) => (1 - t) * position[offset + axis] + t * position[offset + axis + 3]
    // Find the strip crossing the rim height, excluding the folded-under hem.
    let a = 3 * (wrap.at + c)
    const last = a + stride * (wrap.rows - 3), y = rim(1)
    while (a < last && position[a + stride + 1] > y) a += stride
    const blend = (position[a + 1] - y) / (position[a + 1] - position[a + stride + 1])
    expect(blend).toBeGreaterThanOrEqual(0)
    expect(blend).toBeLessThanOrEqual(1)
    const gap = (axis: number) => (1 - blend) * position[a + axis] + blend * position[a + stride + axis] - rim(axis)
    expect(gap(0) * Math.sin(f) - gap(2) * Math.cos(f)).toBeGreaterThan(.002)
  }
})

it.each(['woman-jogger','woman-dress','abaya','rain-f','puffer-f','woman-blazer'])('drapes the head covering over %s with a closed seam and encodable shading', wear => {
  const b = compose({ head:'woman-hijab', wear }), wrap = partOf('wrap')
  const { position, open, weight } = shape(b)
  const top = wrap.at, hem = top + (wrap.rows - 2) * wrap.cols
  for (let c = 0; c < wrap.cols; c++) {
    expect(position[3*(top+c)+1] - position[3*(hem+c)+1]).toBeGreaterThan(.045)
    expect(weight[4*(hem+c)+1]).toBe(0)
  }
  for (let r = 0; r < wrap.rows; r++) {
    const i = top + r*wrap.cols, j = i + wrap.cols - 1
    expect(open.slice(i,j+1).every(v => v >= 0 && v <= 1)).toBe(true)
    for (let a = 0; a < 3; a++) expect(position[3*i+a]).toBeCloseTo(position[3*j+a], 5)
  }
})
