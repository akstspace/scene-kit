import { describe, expect, it } from 'vitest'
import { departures, railPose, routes } from '../src/world/rail-network'
import type { RailLine } from '../src/world/types'

const ring = (dy=0): RailLine => {
  const points=[]
  for(let i=0;i<=72;i++) {
    const a=2*Math.PI*i/72
    points.push(110*Math.cos(a),9+(i===72?dy:0),110*Math.sin(a))
  }
  return {kind:'metro',level:'bridge',service:false,points:new Float32Array(points),start:0}
}

describe('closed metro routes',()=>{
  it('keeps bogies, all three cars, clock and passenger identities through a station at the join',()=>{
    const [route]=routes([ring()],false,[{x:110,z:0,y:9,half:0,heading:Math.PI,name:'Ring'}])
    expect(route.loop).toBe(true)
    expect(route.stops).toHaveLength(1)
    expect(railPose(route,route.length)).toEqual(railPose(route,0))
    const ids=departures(route,0,9).map(c=>c.id)
    expect(ids.length).toBeGreaterThanOrEqual(3)
    expect(ids.length%3).toBe(0)
    let before=departures(route,-.2,9), visits=0
    for(let i=0;i<800;i++) {
      const cars=departures(route,i/5,9)
      if(cars[0].doors && !before[0].doors)visits++
      if(cars[0].doors) {
        expect(cars[0].speed).toBe(0)
        expect(Math.hypot(cars[1].x-110,cars[1].z)).toBeLessThan(.5)
      }
      for(const [j,c] of cars.entries()) {
        expect(c.id).toBe(ids[j])
        const last=before[j]
        expect(Math.hypot(c.x-last.x,c.z-last.z)).toBeLessThan(3.61)
        expect(c.travel-last.travel).toBeGreaterThanOrEqual(-1e-8)
        expect(c.travel-last.travel).toBeLessThan(3.61)
      }
      before=cars
    }
    expect(visits).toBeGreaterThanOrEqual(2)
  })

  it('also closes tiled rings but keeps vertically separated ends open',()=>{
    const line=ring(), split=36*3
    const left={...line,points:line.points.slice(0,split+3)}, right={...line,points:line.points.slice(split)}
    expect(routes([left,right],true).map(r=>r.loop)).toEqual([true])
    expect(routes([ring(5)],true)[0].loop).toBe(false)
    expect(routes([left],true)[0].loop).toBe(false)
  })

  it('keeps short loops moving when a full braking and departure sequence would not fit',()=>{
    const line=ring()
    line.points=line.points.map((v,i)=>i%3===1?v:v*.16)
    const [route]=routes([line],true,[{x:-17.6,z:0,y:9,half:0,heading:0,name:'Short'}])
    expect(route.loop).toBe(true)
    expect(route.stops).toEqual([])
    expect(departures(route,0,5)).toHaveLength(3)
  })
})
