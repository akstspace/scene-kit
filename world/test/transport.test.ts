import { expect, it } from 'vitest'
import { airfield, forecourts } from '../src/world/transport'
import { Cell, FlatBuilder, Kind, Raster, SegGrid, SolidBuilder } from '../src/world/shapes'
import { Cls, type Sign } from '../src/world/types'

const metres=(p:number[])=>p
it('keeps airport paint aligned through chunk clips and separates runway and taxiway surfaces',()=>{
  const runway={pts:[0,40,180,40],p:{class:'runway'}}
  const pavement=new FlatBuilder(), paint=new FlatBuilder()
  airfield([runway,{pts:[0,87,180,87],p:{class:'taxiway'}}],p=>p.map((q,i)=>i%2?q:q-75),100,pavement,paint)
  expect(new Set(pavement.k)).toEqual(new Set([Kind.Asphalt,Kind.ConcreteRoad]))
  expect(new Set(paint.k)).toEqual(new Set([Kind.Paint]))
  // First visible dash is only 15 m long. The next one starts at x=45.
  expect(paint.p.slice(24,36).filter((_,i)=>i%3===0)).toEqual([0,0,15,15])
  expect(paint.p.slice(36,48).filter((_,i)=>i%3===0)).toEqual([45,45,75,75])
})

it('builds one fuel canopy per site, leaves a vehicle lane open and avoids blocked locations',()=>{
  const road=new FlatBuilder(), paint=new FlatBuilder(), solid=new SolidBuilder(), signs:Sign[]=[], cells=new Raster(100)
  const street={ax:0,az:25,bx:100,bz:25,w:7,cls:Cls.Tertiary,bridge:0}
  const grid=new SegGrid<typeof street>()
  grid.add(street)
  const pois=[{x:50,y:50,p:{class:'fuel'}},{x:51,y:51,p:{subclass:'fuel'}},{x:32,y:60,p:{class:'shop'}},
    {x:75,y:41,p:{class:'fuel'}},{x:150,y:50,p:{class:'fuel'}}]
  const sites=forecourts(pois,metres,100,grid,x=>x>65,cells,road,paint,solid,signs,0x3569b3)
  expect(sites).toEqual([{x:50,z:50}])
  expect(signs).toHaveLength(1)
  expect(signs[0]).toMatchObject({text:'FUEL',nz:-1})
  expect(solid.p.every(Number.isFinite)).toBe(true)
  expect(solid.i.length).toBeGreaterThan(300)
  expect(cells.d.some(v=>v===Cell.Solid)).toBe(true)
  expect(cells.d[512*1024+512]).toBe(Cell.Open)
})
