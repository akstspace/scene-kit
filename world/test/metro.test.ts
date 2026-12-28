import { describe, expect, it, vi } from 'vitest'
import { departures, nearestTrack, routes } from '../src/world/rail-network'
import { clipRailTile, railLevel, railWorks, stationSites, tunnelWorks } from '../src/world/rail-works'
import { Cell, CELLS, FlatBuilder, Raster } from '../src/world/shapes'
import type { RailLine } from '../src/world/types'

const line = (values: number[], settings: Partial<RailLine> = {}): RailLine => ({
  kind:'metro', level:'bridge', service:false, start:0, points:new Float32Array(values), ...settings,
})

describe('mapped metro', () => {
  it('joins cropped tracks end-to-end without taking a crossover or jumping between stacked levels', () => {
    const upper = [line([0,9,0,85,9,0]),line([85.3,9,.2,190,9,0]),line([190,9,0,270,9,0])]
    const shadow = line([85,-8,0,270,-8,-3],{level:'tunnel'})
    const siding = line([190,9,0,270,9,5],{service:true})
    const rail = line([85,9,0,180,9,0],{kind:'rail'})
    const result = routes([siding, shadow, rail, ...upper.slice().reverse()],true)
    expect(result).toHaveLength(2)
    expect(result.map(r=>Math.round(r.length)).sort()).toEqual([185,270])
    expect(result.every(r=>r.points.every(p=>p.y===r.points[0].y))).toBe(true)
  })

  it('samples deterministic opposing trains and stops all carriages before opening the platform-side doors', () => {
    const [a,b]=routes([line([0,9,0,460,9,0]),line([0,9,4.6,460,9,4.6])],true,[
      {x:220,y:9,z:2.3,heading:Math.PI/2,half:2.3,name:'Test interchange'},
    ])
    expect(a.direction).toBe(-b.direction)
    expect(a.stops).toHaveLength(1)
    expect(b.stops).toHaveLength(1)
    const random=vi.spyOn(Math,'random')
    try {
      const visits=Array.from({length:220},(_,i)=>departures(a,i/4,71))
      const dwell=visits.find(v=>v.filter(c=>c.speed===0 && Math.abs(c.doors)>.999).length===3)
      expect(dwell).toBeDefined()
      const parked=dwell!.filter(c=>c.speed===0)
      expect(parked.find(c=>c.cab==='middle')!.x).toBeCloseTo(220)
      expect(new Set(parked.map(c=>c.doors)).size).toBe(1)
      expect(parked.map(c=>c.travel)).toEqual(expect.arrayContaining([a.stops[0].d,a.stops[0].d-17.8]))
      expect(departures(a,16,71)).toEqual(visits[64])
      expect(departures(a,16,72)).not.toEqual(visits[64])
      expect(random).not.toHaveBeenCalled()
    } finally { random.mockRestore() }
  })

  it('creates elevated geometry, pier footprints, a graded cutting and a separate lined tunnel', () => {
    const source=[
      {pts:[5,20,115,20],p:{class:'transit',subclass:'subway',brunnel:'bridge',layer:2}},
      {pts:[115,20,215,20],p:{class:'transit',subclass:'subway'}},
      {pts:[215,20,290,20],p:{class:'transit',subclass:'subway',brunnel:'tunnel'}},
      {pts:[5,36,110,36],p:{class:'rail',subclass:'rail'}},
    ]
    const road=new FlatBuilder(), marks=new FlatBuilder(), cells=new Raster(300)
    const stations=stationSites(source,[{x:48,y:20,p:{class:'railway',subclass:'subway',name:'Test station'}}],p=>p,300)
    expect(stations[0]).toMatchObject({name:'Test station',y:railLevel(source[0])})
    const {rails,viaduct,cutting}=railWorks(source,p=>p,300,road,marks,new FlatBuilder(),{} as never,cells,()=>true,stations)
    expect(rails.map(r=>r.level)).toEqual(['bridge','ramp','tunnel','surface'])
    expect(viaduct.index.length).toBeGreaterThan(500)
    expect(cells.d.some(c=>c===Cell.Solid)).toBe(true)
    expect(cutting.index.length).toBeGreaterThan(0)
    expect(road.i.length).toBeGreaterThan(0)
    const at=nearestTrack(rails,226,21,true,3)
    expect(at).toMatchObject({x:226,z:20,y:-8,distance:1})
    const tunnel=tunnelWorks(rails,stations)
    const first=tunnel.walls.normal.slice(0,3)
    expect(first[2]).toBeLessThan(-.9) // lit inner face, not the back of the lining
    expect(tunnel.fixtures.index.length).toBeGreaterThan(0)
    expect(tunnel.lamps.every(p=>p.y<0)).toBe(true)
  })

  it('keeps rails, piers and ramp grades continuous when the same tile is built in more than one chunk', () => {
    const src=[
      {pts:[0,14,55,14],p:{subclass:'subway',brunnel:'bridge'}},
      {pts:[55,14,182,14],p:{subclass:'subway'}},
      {pts:[182,14,220,16],p:{subclass:'subway',brunnel:'tunnel'}},
    ]
    const make = (origin:number) => railWorks(src,p=>p.map((x,i)=>i%2===0?x-origin:x),110,new FlatBuilder(),new FlatBuilder(),new FlatBuilder(),{has:()=>false},new Raster(110),()=>true)
    const left=make(0), right=make(110)
    const a=left.rails.find(r=>r.level==='ramp')!, b=right.rails.find(r=>r.level==='ramp')!
    expect(a.points.at(-2)).toBe(b.points[1])
    expect(a.points.at(-1)).toBe(b.points[2])
    expect(left.viaduct.position.every(Number.isFinite)).toBe(true)
    expect(right.viaduct.position.every(Number.isFinite)).toBe(true)
    expect(left.cutting.position.length).toBeLessThan(CELLS)
  })

  it('carries a grade through independently buffered tiles without rendering their overlap', () => {
    const p={subclass:'subway'}, bridge={...p,brunnel:'bridge'}
    const west=clipRailTile([{pts:[80,20,160,20],p:bridge},{pts:[160,20,264,20],p}],200,.5)
    const east=clipRailTile([{pts:[180,20,-40,20],p},{pts:[-40,20,-64,20],p:bridge}],200,.5)
    const metres=(pts:number[])=>pts.map(x=>x*.5)
    const make=(src:typeof west)=>railWorks(src,metres,100,new FlatBuilder(),new FlatBuilder(),new FlatBuilder(),
      {has:()=>false},new Raster(100),()=>true).rails.find(r=>r.level==='ramp')!.points
    const a=make(west), b=make(east)
    expect(east).toHaveLength(1)
    expect(a.at(-3)).toBe(100)
    expect(b.at(-3)).toBe(0)
    expect(a.at(-2)).toBeCloseTo(9*(1-20/126))
    expect(b.at(-2)).toBe(a.at(-2))
    expect(stationSites(east,[{x:0,y:20,p:{...p,class:'railway'}}],metres,100)[0].y).toBeCloseTo(a.at(-2)!)
  })

  it('selects the tunnel at camera height and confines portal runoff to the covered approach', () => {
    const upper=line([0,-8,0,40,-8,0],{level:'tunnel'})
    const lower=line([0,-14,0,40,-14,0],{level:'tunnel'})
    const approach=line([-10,-5.7,0,0,-8,0],{level:'ramp'})
    const lines=[upper,lower,approach]
    expect(nearestTrack(lines,10,1.9,true,3,-12.1)?.line).toBe(lower)
    expect(nearestTrack(lines,10,1.9,true,3,-6.1)?.line).toBe(upper)
    expect(nearestTrack(lines,10,1.9,true,3,1.6)).toBeUndefined()
    expect(tunnelWorks([upper,lower],[]).drips).toHaveLength(0)
    expect(tunnelWorks(lines,[]).drips.every(q=>q.x<0 && q.y<0 && q.fall===2.9)).toBe(true)
    expect(tunnelWorks(lines,[]).drips.length).toBeGreaterThan(0)
    expect(tunnelWorks([upper,lower],[],true).walls.index).toHaveLength(0)
    expect(tunnelWorks(lines,[],true).walls.index.length).toBeGreaterThan(0)
  })

  it('projects stations onto the same grade as the track and splits the exposed and covered approaches at the portal', () => {
    const src=[
      {pts:[5,16,50,16],p:{subclass:'subway',brunnel:'bridge'}},
      {pts:[50,16,257,16],p:{subclass:'subway'}},
      {pts:[257,16,290,16],p:{subclass:'subway',brunnel:'tunnel'}},
    ]
    const sites=stationSites(src,[{x:91,y:16,p:{class:'railway',subclass:'subway'}}],p=>p,300)
    const {rails}=railWorks(src,p=>p,300,new FlatBuilder(),new FlatBuilder(),new FlatBuilder(),{has:()=>false},new Raster(300),()=>true,sites)
    const grade=rails.find(l=>l.level==='ramp')!
    expect(sites[0].y).toBeCloseTo(nearestTrack([grade],91,16)!.y)
    expect(grade.points.some((v,i)=>i%3===1 && Math.abs(v+5.7)<1e-6)).toBe(true)
  })
})
