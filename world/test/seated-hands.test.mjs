import { expect, it } from 'vitest'
import { DataUtils } from 'three'
import { Rig, pose, newAct, grasp } from '../src/people/pose'
import { BONES, bonesAt, partOf, shape } from '../src/people/shape'
import { HAND_WIDE, prepareHands } from '../src/people/hands'
import { Steps } from '../src/people/steps'
import { CLOTHES, compose } from '../src/people/wardrobe'

// Skin the actual cloth and sample each triangle under the hand. A constant
// thigh radius misses both the taper of trousers and the folds of a skirt.
function clearance(body, mesh, bones, side, hand) {
  const leg = partOf(body.skirt ? 'torso' : side ? 'legL' : 'legR')
  const transform = (bone, p, k) => {
    const o = 12*bone + 4*k
    return bones[o]*p[0] + bones[o+1]*p[1] + bones[o+2]*p[2] + bones[o+3]
  }
  const ease = t => t<=0 ? 0 : t>=1 ? 1 : t*t*(3-2*t)
  const cloth = Array.from({length:leg.rows*leg.cols}, (_,j) => {
    const i = leg.at+j, p = mesh.position.subarray(3*i,3*i+3)
    const panel = bonesAt(leg,j%leg.cols)
    return [0,1,2].map(k => {
      const lap = panel.reduce((s,b,a)=>s + mesh.weight[4*i+a]*transform(b,p,k),0)
      if (!body.skirt) return lap
      const right = ease((p[0]+.075)/.15), knee = ease((body.joints.kneeR[1]-p[1]+.046)/.152)
      const shin = right*transform(BONES.indexOf('shankR'),p,k) + (1-right)*transform(BONES.indexOf('shankL'),p,k)
      return lap + knee*(shin-lap)
    })
  })
  const code = grasp[side], grip = BONES.indexOf(side ? 'gripL' : 'gripR')
  const samples = []
  for (const i of new Set(hand.near)) {
    const read = (pose, k) => DataUtils.fromHalfFloat(hand.data[(2*pose*hand.rows*HAND_WIDE+i)*4+k])
    const p = [0,1,2].map(k=>read(Math.floor(code/16),k)*(1-code%1)+read(Math.floor(code)%16,k)*(code%1))
    if (p[2]>0 || p[1]>-.01) continue
    samples.push({x:transform(grip,p,0), y:transform(grip,p,1), z:transform(grip,p,2), finger:p[2]<-.111})
  }
  const gaps = [Infinity,Infinity]
  function check([x,y,z], [u,v,w], [a,b,c]) {
    const det = (u-x)*(c-z)-(w-z)*(a-x)
    if (Math.abs(det)<1e-10 || Math.min(z,w,c)>-.055 || Math.max(y,v,b)<.16) return
    const lo = Math.min(x,u,a), hi = Math.max(x,u,a)
    for (const p of samples) {
      if (p.x<lo || p.x>hi) continue
      const s = ((p.x-x)*(c-z)-(p.z-z)*(a-x))/det, t = ((u-x)*(p.z-z)-(w-z)*(p.x-x))/det
      if (s<0 || t<0 || s+t>1) continue
      const k = Number(p.finger)
      gaps[k] = Math.min(gaps[k], p.y-y-s*(v-y)-t*(b-y))
    }
  }
  for (let j=0; j<cloth.length-leg.cols; j++) if (j%leg.cols<leg.cols-1) {
    const next = j+leg.cols
    check(cloth[j],cloth[j+1],cloth[next]); check(cloth[j+1],cloth[next+1],cloth[next])
  }
  return gaps
}

it.each([['woman-dress', .95], ['man-shirt', 1.13], ['woman-sari', 1], ['man-tourist', 1], ['woman-jogger', 1.13], ['coat-f', 1]])('rests both hands over the %s lap and releases smoothly', async (name, scale) => {
  const hand = await prepareHands(), body = compose({head:CLOTHES[name].pic,wear:name})
  const rig = new Rig(body), bones = new Float32Array(12 * BONES.length), mesh = shape(body)
  const steps = new Steps(rig.half * scale, rig.ahead * scale)
  const act = { ...newAct(), seatPlanted: true, seat: .45 }
  rig.seatedBalls.forEach(([x, , z], i) => Object.assign(steps.feet[i], { x: x * scale, z: z * scale, load: 1 }))
  let prev, jump = 0
  for (let j = 0; j <= 100; j++) {
    act.sit = 1 - j / 100
    act.stoop = .42 * Math.sin(Math.PI * Math.sqrt(j / 100))
    pose(bones, 0, rig, steps, act, 0, -rig.riseTravel * scale * j / 100, 0, 0, scale, j / 100)
    const hands = bones.slice(BONES.indexOf('gripR') * 12, BONES.indexOf('gripL') * 12 + 12)
    if (prev) jump = Math.max(jump, ...hands.map((v, k) => Math.abs(v - prev[k])))
    else for (const k of [0, 12]) {
      expect(hands[k + 5]).toBeGreaterThan(.8) // back up
      expect(hands[k + 10]).toBeGreaterThan(.7) // fingers forward
      const gaps = clearance(body, mesh, bones, k / 12, hand)
      expect(Math.min(...gaps)).toBeGreaterThan(-.003)
      expect(Math.min(...gaps)).toBeLessThan(.006)
      expect(Math.max(...gaps)).toBeLessThan(.011)
    }
    prev = hands
  }
  expect(jump).toBeLessThan(.12)
})
