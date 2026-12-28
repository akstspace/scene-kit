import { describe, expect, it, vi } from 'vitest'
import { Metro } from '../src/world/metro'
import { departures, routes, type MetroCar } from '../src/world/rail-network'
import type { RailLine } from '../src/world/types'

vi.mock('../src/meshes/vehicles/coat',()=>({}))
vi.mock('../src/meshes/metro',()=>({}))

const line=(...points:number[]):RailLine=>({kind:'metro',level:'bridge',service:false,start:0,points:new Float32Array(points)})
function add(m:Metro,x:number) {
  m.add(String(x),x,0,[line(0,9,0,800,9,0),line(800,9,5,0,9,5)],
    [{x:340,y:9,z:2.5,heading:Math.PI/2,half:2.5,name:'Test'}])
}
function samePose(before:MetroCar[],after:MetroCar[]) {
  expect(before.length).toBeGreaterThan(0)
  for(const a of before) {
    const b=after.find(c=>c.id===a.id)!
    expect(b).toBeDefined()
    for(const k of ['x','y','z','heading','pitch','speed','doors','travel'] as const)expect(b[k]).toBeCloseTo(a[k],7)
  }
}

describe('streaming metro schedules',()=>{
  it('keeps both directions, dwell and wheel rotation through upstream stop additions and evictions',()=>{
    const m=new Metro('',true)
    add(m,0)
    const sample=()=>Array.from({length:42},(_,t)=>{
      m.update(t,400,0,2000)
      return m.cars.filter(c=>c.x>80 && c.x<720)
    })
    const base=sample()
    expect(new Set(base.flat().filter(c=>Math.abs(c.doors)>.99).map(c=>c.z))).toEqual(new Set([0,5]))
    for(const x of [-800,800])add(m,x)
    const extended=sample()
    expect(m.paths.map(r=>r.priorStops)).toEqual([1,1])
    m.remove('-800');m.remove('800')
    const trimmed=sample()
    for(const t of base.keys()) {
      samePose(base[t],extended[t]);samePose(base[t],trimmed[t])
    }
  })

  it('keeps a single shared edge when a quantised tile seam replaces its endpoint',()=>{
    const trunk=line(100,9,0,900,9,0)
    const [old]=routes([trunk],true)
    const [next]=routes([trunk,line(-100,9,0,100.5,9,0)],true,[],[old])
    const cars=departures(old,14,23).filter(c=>c.x>125)
    samePose(cars,departures(next,14,23))
  })

  it('retains the physical direction when an extension reverses point order',()=>{
    const trunk=line(0,9,0,1,9,800)
    const [old]=routes([trunk],true)
    const [next]=routes([trunk,line(1,9,800,-10,9,1100)],true,[],[old])
    expect(next.direction).toBe(-old.direction)
    samePose(departures(old,12,17),departures(next,12,17))
  })

  it('keeps film replay independent of preload order and intermediate updates',()=>{
    vi.stubGlobal('location',{search:'?debug&film'})
    try {
      const replay=(xs:number[])=>{
        const m=new Metro('',true)
        for(const x of xs) {add(m,x);m.update(9,0,0,2000)}
        m.update(3,0,0,2000)
        return m.cars
      }
      const a=replay([0,800,-800])
      expect(a.length).toBeGreaterThan(0)
      expect(replay([-800,0,800])).toEqual(a)
    } finally {vi.unstubAllGlobals()}
  })
})
