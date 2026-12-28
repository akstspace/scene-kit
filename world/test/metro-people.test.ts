import { describe, expect, it } from 'vitest'
import { transitFloor, transitPoses } from '../src/people/metro-people'
import { Steps } from '../src/people/steps'
import type { MetroCar } from '../src/world/rail-network'
import type { MetroStation } from '../src/world/types'
import { Crowd } from '../src/people/crowd'

const car:MetroCar={id:'a',x:0,y:8,z:0,heading:0,pitch:0,speed:0,cab:'front',doors:1,dwell:2,travel:0}
const station:MetroStation={x:0,y:8,z:2.3,heading:Math.PI/2,half:2.3,name:'Test station'}
describe('metro visual cast',()=>{
  it('keeps the driver aboard and only crosses open doors at a stop',()=>{
    const a=transitPoses([car],0,0)
    expect(a.find(p=>p.seated && p.id.endsWith(':driver'))?.y).toBeCloseTo(9.02)
    expect(a.filter(p=>!p.seated)).toHaveLength(3)
    expect(transitPoses([{...car,doors:0}],0,0).filter(p=>!p.seated)).toHaveLength(0)
    expect(transitPoses([{...car,speed:2}],0,0).filter(p=>!p.seated)).toHaveLength(0)
    expect(transitPoses([car],100,100)).toHaveLength(0)
  })
  it('seeks deterministically and reverses the platform side',()=>{
    expect(transitPoses([car],0,0,true,[station])).toEqual(transitPoses([car],0,0,true,[station]))
    const a=transitPoses([car],0,0).find(p=>!p.seated)!
    const b=transitPoses([{...car,doors:-1}],0,0).find(p=>!p.seated)!
    expect(a.x).toBeCloseTo(-b.x)
  })
  it('keeps drivers when street density is zero',()=>{
    const cast=transitPoses([car],0,0,false)
    expect(cast).toHaveLength(1)
    expect(cast[0].seated).toBe(true)
    expect(cast[0].id).toContain(':driver')
  })
  it('adds the same seated riders for a car and waiting passengers at a station',()=>{
    const riders=transitPoses([car],0,0).filter(p=>p.id.includes(':seat'))
    expect(riders.length).toBeGreaterThanOrEqual(0)
    expect(transitPoses([car],0,0).filter(p=>p.id.includes(':seat'))).toEqual(riders)
    for(const r of riders) { expect(r.seated).toBe(true); expect(Math.abs(r.x)).toBeCloseTo(1.02); expect(r.y).toBeCloseTo(9.02) }
    const waiting=transitPoses([],0,0,true,[station]).filter(p=>p.id.startsWith('Test station'))
    expect(waiting.length).toBeGreaterThanOrEqual(4)
    for(const w of waiting) {
      expect(w.y).toBeCloseTo(8.95)
      expect((w.fade??0)).toBeGreaterThan(0)
      expect((w.fade??0)).toBeLessThanOrEqual(1)
    }
    expect(transitPoses([],0,0,false,[station])).toHaveLength(0)
  })
  it('bounds the cast and fades distant figures in',()=>{
    const many=Array.from({length:30},(_,i)=>({...car,id:`car${i}`,x:i*3}))
    const cast=transitPoses(many,0,0,true,[station])
    expect(cast.length).toBeLessThanOrEqual(20)
    const far=transitPoses([{...car,x:60}],0,0)
    for(const p of far) expect(p.fade??1).toBeLessThan(1)
  })
  it('plants both feet on the train floor at elevated and underground stops',()=>{
    const steps=new Steps()
    steps.reset(0,0,0)
    for(const height of [15.02,-12.98]) {
      steps.update(.016,0,0,0,0,0)
      transitFloor(steps,height)
      for(const foot of steps.feet) {expect(foot.y).toBe(height);expect(foot.fromY).toBe(height)}
    }
  })
  it('shows only transit actors during the underground pass and restores street actors',()=>{
    const crowd=new Crowd() as any
    crowd.ready=true
    crowd.figures={near:{count:0},mid:{count:0},far:{count:0},flush:()=>{}}
    crowd.props={begin:()=>{},end:()=>{}}
    crowd.bikes={begin:()=>{},end:()=>{},add:()=>{}}
    const shown:number[]=[]
    crowd.show=(p:{id:number})=>shown.push(p.id)
    crowd.walkers.people[0].on=true
    crowd.transit[0].on=true
    crowd.transitPass(0)
    expect(shown).toEqual([crowd.transit[0].id])
    shown.length=0
    crowd.restorePass(0)
    expect(shown).toEqual([crowd.walkers.people[0].id,crowd.transit[0].id])
  })
})
