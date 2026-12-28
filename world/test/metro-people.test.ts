import { describe, expect, it } from 'vitest'
import { transitFloor, transitPoses } from '../src/people/metro-people'
import { Steps } from '../src/people/steps'
import type { MetroCar } from '../src/world/rail-network'
import { Crowd } from '../src/people/crowd'

const car:MetroCar={id:'a',x:0,y:8,z:0,heading:0,pitch:0,speed:0,cab:'front',doors:1,dwell:2,travel:0}
describe('metro visual cast',()=>{
  it('keeps the driver aboard and only crosses open doors at a stop',()=>{
    const a=transitPoses([car],0,0)
    expect(a.find(p=>p.seated)?.y).toBeCloseTo(9.02)
    expect(a.filter(p=>!p.seated)).toHaveLength(3)
    expect(transitPoses([{...car,doors:0}],0,0)).toHaveLength(1)
    expect(transitPoses([{...car,speed:2}],0,0)).toHaveLength(1)
    expect(transitPoses([car],100,100)).toHaveLength(0)
  })
  it('seeks deterministically and reverses the platform side',()=>{
    expect(transitPoses([car],0,0)).toEqual(transitPoses([car],0,0))
    const a=transitPoses([car],0,0).find(p=>!p.seated)!
    const b=transitPoses([{...car,doors:-1}],0,0).find(p=>!p.seated)!
    expect(a.x).toBeCloseTo(-b.x)
  })
  it('keeps drivers when street density is zero',()=>{
    const cast=transitPoses([car],0,0,false)
    expect(cast).toHaveLength(1)
    expect(cast[0].seated).toBe(true)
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
