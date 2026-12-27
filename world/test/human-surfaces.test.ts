import { expect, it } from 'vitest'
import { packRelief } from '../src/people/pictures'
import { CLOTHES, HEADS, compose, textile } from '../src/people/wardrobe'
import { BONES, partOf, shape } from '../src/people/shape'
import { grasp, newAct, pose, Rig } from '../src/people/pose'
import { Steps } from '../src/people/steps'
import { glanceAt } from '../src/people/eyes'

it('packs independent fabric heights into GBA without premultiplication or a second flip', () => {
  const skin = new Uint8ClampedArray([10,10,10,255, 20,20,20,255, 30,30,30,255, 40,40,40,255])
  const cloth = new Uint8ClampedArray([8,1,7,255, 9,3,4,255, 183,255,0,255, 64,17,200,255])
  expect([...packRelief(skin,cloth,2,2)]).toEqual([30,183,255,0, 40,64,17,200, 10,8,1,7, 20,9,3,4])
  expect(() => packRelief(skin,cloth,2,3)).toThrow(RangeError)
})

it('selects weave and finish by costume, including the rain and tailored variants', () => {
  expect(textile('man-casual')[0]).toBe(0)
  expect(textile('man-suit')[0]).toBe(1)
  expect(textile('rain')).toEqual(textile('rain-f'))
  expect(textile('rain')[0]).toBe(2)
  expect(textile('rain')[1]).toBeLessThan(textile('man-hoodie')[1])
  expect(compose({head:'man-shirt',wear:'rain'})).toMatchObject({zip:true,trainers:true})
  expect(compose({head:'man-shirt',wear:'man-suit'})).toMatchObject({zip:false,trainers:false})
  expect(compose({head:'woman-denim',wear:'woman-jogger'})).toMatchObject({zip:false,trainers:true})
  for (const wear of Object.keys(CLOTHES)) {
    const [channel, rough] = textile(wear)
    expect([0,1,2]).toContain(channel)
    expect(rough > 0 && rough <= 1).toBe(true)
  }
})

it('holds fixation between short glances and never snaps at a delivery frame boundary', () => {
  for (const id of [0, 7, 23]) {
    const t = (9 - id * .713) / 1.3
    expect(glanceAt(t - .0001,id)).toBeCloseTo(glanceAt(t + .0001,id),5)
    expect(glanceAt(t + .1,id)).toBe(glanceAt(t + .65,id))
    expect(glanceAt(t + .04,id)).not.toBe(glanceAt(t + .1,id))
  }
})

it('closes the limb and torso seams on all cuts across builds and face charts', () => {
  const heads = Object.keys(HEADS)
  for (const [k,wear] of Object.keys(CLOTHES).entries()) {
    const body = compose({ head: heads[k % heads.length], wear, face: 3, girth: k % 2 ? .84 : 1.15 })
    const {position, normal, weight} = shape(body)
    expect([position,normal,weight].every(a => a.every(Number.isFinite)), wear).toBe(true)
    for (const id of ['torso','legR','legL','armR','armL','shoeR','shoeL']) {
      const {at,rows,cols} = partOf(id)
      let seam = 0, lightSeam = 0
      for (let r = 0; r < rows; r++) {
        const left = (at + r * cols)*3, right = left + (cols-1)*3
        for (let c = 0; c < 3; c++) {
          seam = Math.max(seam, Math.abs(position[left+c] - position[right+c]))
          lightSeam = Math.max(lightSeam, Math.abs(normal[left+c] - normal[right+c]))
        }
      }
      expect(seam,`${wear} ${id}`).toBeLessThan(.0001)
      expect(lightSeam,`${wear} ${id} normals`).toBeLessThan(.0001)
    }
  }
})

it('relaxes each free hand at opposite stride phases and keeps contact grasps stable', () => {
  const rig = new Rig(compose({head:'man-shirt',wear:'rain'})), data = new Float32Array(BONES.length * 12)
  function sample(phase: number, held = false) {
    const steps = new Steps(rig.half,rig.ahead)
    steps.reset(0,0,0,phase); steps.going = 1
    const act = newAct()
    if (held) { act.cup = 1; act.carry = 1 }
    pose(data,0,rig,steps,act,0,0,0,1.35,1,phase)
    return [...grasp]
  }
  const a = sample(0), b = sample(.5)
  expect(a[0]-b[0]).toBeGreaterThan(.1)
  expect(b[1]-a[1]).toBeGreaterThan(.1)
  expect(sample(0,true)).toEqual(sample(.5,true))
})
