import { Cell, clipLine, FlatBuilder, Kind, Raster, rgb, segDist, SolidBuilder, type SegGrid } from './shapes'
import { Cls, type Sign } from './types'

type Road = {ax:number;az:number;bx:number;bz:number;w:number;cls:Cls;bridge:number}
type Tags = Record<string,unknown>
const white=rgb(0xebe9dc), yellow=rgb(0xe4ae38), black=rgb(0x32383d), grey=rgb(0xb7bdbe)

/** Airport pavement has its own paint and never contributes lanes to road routing. */
export function airfield(lines:{pts:number[];p:Tags}[], metres:(r:number[])=>number[], size:number,
  pavement:FlatBuilder, paint:FlatBuilder) {
  for(const {pts,p} of lines) {
    const runway=p.class==='runway'
    if(!runway && p.class!=='taxiway')continue
    const width=Math.max(5,Math.min(80,Number(p.width)||(runway?42:16)))
    for(const piece of clipLine(metres(pts),0,0,size,size)) {
      const path=piece.pts
      if(path.every((v,i)=>i%2 || v===size) || path.every((v,i)=>!(i%2) || v===size))continue
      pavement.ribbon(path,width,runway?rgb(0x535354):rgb(0x88847e),runway?Kind.Asphalt:Kind.ConcreteRoad,false,piece.start)
      let start=piece.start
      for(let i=0;i+3<path.length;i+=2) {
        const [ax,az,bx,bz]=path.slice(i,i+4), l=Math.hypot(bx-ax,bz-az)
        if(l<.001) continue
        const u=(bx-ax)/l, v=(bz-az)/l
        if(runway) {
          for(const s of [-1,1]) {
            const w=s*(width/2-.65)
            paint.quad(ax-v*w,az+u*w,bx-v*w,bz+u*w,.31,white,Kind.Paint,start)
          }
          for(let t=-(start%60);t<l;t+=60) {
            const a=Math.max(0,t), b=Math.min(l,t+30)
            if(b>a)paint.quad(ax+u*a,az+v*a,ax+u*b,az+v*b,.76,white,Kind.Paint,start+a)
          }
        } else paint.quad(ax,az,bx,bz,.21,yellow,Kind.Paint,start)
        start+=l
      }
    }
  }
}

/** Compact roadside islands for fuel POIs. Keep approach lanes passable and
 * use the chunk's existing sign atlas and static geometry batches. */
export function forecourts<R extends Road>(pois:{x:number;y:number;p:Tags}[], metres:(r:number[])=>number[],
  size:number, streets:SegGrid<R>, blocked:(x:number,z:number)=>boolean, cells:Raster,
  road:FlatBuilder, marks:FlatBuilder, solid:SolidBuilder, signs:Sign[], accent:number) {
  const stripe=rgb(accent), sites:{x:number;z:number}[]=[]
  for(const q of pois) {
    if(q.p.class!=='fuel' && q.p.subclass!=='fuel' && q.p.amenity!=='fuel')continue
    const [x,z]=metres([q.x,q.y])
    if(x<0 || z<0 || x>=size || z>=size || sites.some(s=>Math.hypot(s.x-x,s.z-z)<11))continue
    let nx=0,nz=-1,dist=38
    const near=streets.near(x,z,38)
    for(const s of near) {
      if(s.bridge || s.cls>Cls.Service)continue
      const a=segDist(x,z,s.ax,s.az,s.bx,s.bz)
      if(a.d<dist && a.d>.01) { nx=(a.x-x)/a.d;nz=(a.z-z)/a.d;dist=a.d }
    }
    // OSM sometimes places the POI on the cashier building. Look just in
    // front as well, but skip a congested site instead of paving over it.
    let cx=x,cz=z
    const at=(u:number,v:number):[number,number]=>[cx+nx*v-nz*u, cz+nz*v+nx*u]
    const fits=(offset:number)=>{
      cx=x+nx*offset;cz=z+nz*offset
      if(cx<6.3 || cz<6.3 || cx>size-6.3 || cz>size-6.3 || sites.some(s=>Math.hypot(s.x-cx,s.z-cz)<12.6))return false
      for(const s of near)if(!s.bridge && s.cls<=Cls.Service && segDist(cx,cz,s.ax,s.az,s.bx,s.bz).d<s.w/2+4.8)return false
      for(const u of [-4.6,-2.3,0,2.3,4.6])for(const v of [-3.6,0,3.6])if(blocked(...at(u,v)))return false
      return true
    }
    if(![0,6,10,-6].some(fits))continue
    sites.push({x:cx,z:cz})
    const box=(u:number,v:number,w:number,d:number,lo:number,hi:number,c=white)=>solid.beam(...at(u-w/2,v),...at(u+w/2,v),d,lo,hi,c)
    road.quad(...at(-4.9,0),...at(4.9,0),7.8,rgb(0xb9b3a5),Kind.ConcreteRoad)
    cells.poly([[...at(-4.9,-3.9),...at(4.9,-3.9),...at(4.9,3.9),...at(-4.9,3.9)]],Cell.Open)
    box(0,0,8.9,6.8,4.44,4.81)
    box(0,0,8.95,6.85,4.49,4.65,stripe)
    box(0,0,8.5,6.45,4.36,4.44,grey)
    // Underside of the canopy. SolidBuilder beams normally have no soffit.
    const first=solid.count
    for(const [u,v] of [[-4.25,-3.225],[4.25,-3.225],[4.25,3.225],[-4.25,3.225]]) {
      const [px,pz]=at(u,v);solid.vert(px,4.36,pz,0,-1,0,grey)
    }
    solid.i.push(first,first+2,first+1,first,first+3,first+2)
    for(const u of [-2.4,2.4]) {
      box(u,0,1.05,3.9,0,.14,grey)
      cells.poly([[...at(u-.53,-1.95),...at(u+.53,-1.95),...at(u+.53,1.95),...at(u-.53,1.95)]],Cell.Solid)
      box(u,0,.33,.32,.14,4.37)
      for(const s of [-1,1]) {
        const v=s*.92
        box(u,v,.87,.53,.14,1.84)
        box(u,v,.88,.54,.19,.82,stripe)
        box(u,v,.88,.55,1.06,1.52,black)
        box(u,v,.89,.56,1.28,1.44,grey)
        box(u,s*1.71,.105,.105,.14,.93,yellow)
        box(u,s*1.71,.11,.11,.66,.76,black)
        for(const t of [-1,1]) {
          box(u+t*.51,v,.055,.05,.41,1.64,black)
          box(u+t*.465,v,.15,.06,.37,.45,black)
          box(u+t*.45,v,.17,.08,1.53,1.65,black)
        }
        marks.quad(...at(u+s*.64,-2.6),...at(u+s*.64,2.6),.084,yellow,Kind.Paint)
      }
    }
    box(0,3.44,3.1,.12,4.4,4.95,stripe)
    const [px,pz]=at(0,3.51)
    signs.push({x:px,y:4.66,z:pz,nx,nz,text:'FUEL',ink:'#fffdf6',max:2.86,h:.47,tint:0})
  }
  return sites
}
