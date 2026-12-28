import { Cell, clipLine, FlatBuilder, Kind, Raster, rgb, segDist, SegGrid, SolidBuilder, type RGB } from './shapes'
import { RAIL_BORE as BORE, type MetroStation, type RailLine, type Sign } from './types'

type Source = { pts: number[]; p: Record<string, string | number | boolean | undefined>; seam?: [number,number] }
type Point = [number, number, number]
const concrete = rgb(0xbcb7aa), fascia = rgb(0xd0cdc4), dark = rgb(0x474440), steel = rgb(0x92979a)

function anchors(source:Source[]) {
  const heights=new Map<string,number>()
  const key=(r:Source,i:number)=>`${r.pts[i]},${r.pts[i+1]}`
  for(const r of source) {
    const height=railLevel(r)
    if(height && !r.p.service) for(const i of [0,r.pts.length-2]) heights.set(key(r,i),height)
  }
  return (r:Source,i:number)=>railLevel(r) || heights.get(key(r,i)) || 0
}

const gradeRun=(height:number)=>Math.max(120,Math.abs(height)*14)
function pathLength(p:number[]) {
  let n=0
  for(let i=2;i<p.length;i+=2)n+=Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1])
  return n
}

/** Use only the first 64 tile units of the provider's overlap on either side
 * of a seam. A more distant anchor may be visible to only one tile. */
export function clipRailTile(source:Source[],extent:number,unit:number) {
  const anchor=anchors(source), out:Source[]=[]
  for(const r of source) {
    const pieces=clipLine(r.pts,0,0,extent,extent)
    if(!pieces.length)continue
    const a=anchor(r,0), b=anchor(r,r.pts.length-2)
    const total=pathLength(r.pts)
    function at(d:number) {
      if(railLevel(r))return a
      const left=a && d<64, right=b && total-d<64
      if(left && right)return a+(b-a)*d/total
      if(left)return a*Math.max(0,1-d*unit/gradeRun(a))
      if(right)return b*Math.max(0,1-(total-d)*unit/gradeRun(b))
      return 0
    }
    for(const {pts,start} of pieces) {
      const end=start+pathLength(pts)
      out.push({pts,p:r.p,seam:[start===0?a:at(start),Math.abs(end-total)<1e-6?b:at(end)]})
    }
  }
  return out
}

/** Use the same height and approach model for tracks and station projection. */
function profiles(source:Source[]) {
  const anchor=anchors(source)
  return (r:Source,points:number[])=>{
    const [from,to]=r.seam ?? [anchor(r,0),anchor(r,r.pts.length-2)]
    const length=pathLength(points)
    const run=from && to ? length : Math.min(length,gradeRun(from-to))
    const level:RailLine['level']=from!==to ? 'ramp' : from>0 ? 'bridge' : from<0 ? 'tunnel' : 'surface'
    const breaks:number[]=[]
    if(level==='ramp') {
      if(!from && length>run) breaks.push(length-run)
      if(!to && length>run) breaks.push(run)
      if((from<BORE)!==(to<BORE)) breaks.push((from ? 0 : length-run)+(BORE-from)/(to-from)*run)
    }
    function height(d:number) {
      if(level!=='ramp' || !length)return from
      if(!from)return to*Math.max(0,1-(length-d)/run)
      if(!to)return from*Math.max(0,1-d/run)
      return from+(to-from)*Math.max(0,Math.min(1,d/length))
    }
    return {level,length,height,breaks}
  }
}

export function stationSites(source:Source[],pois:{x:number;y:number;p:Source['p']}[],metres:(p:number[])=>number[],size:number,margin=0) {
  const stations:MetroStation[]=[]
  const tracks=source.filter(r=>!r.p.service && ['subway','light_rail','monorail'].includes(String(r.p.subclass)))
  if(!tracks.length)return stations
  const profile=profiles(source)
  for(const q of pois) {
    if(q.p.class!=='railway' || !['subway','light_rail','station'].includes(String(q.p.subclass)))continue
    const [x,z]=metres([q.x,q.y])
    if(x< -margin || z< -margin || x>=size+margin || z>=size+margin)continue
    const candidates=tracks.map(track=>{
      const p=metres(track.pts)
      const {height}=profile(track,p)
      let best={d:Infinity,x,z,heading:0,y:height(0)}, travel=0
      for(let i=0;i+3<p.length;i+=2) {
        const a=segDist(x,z,p[i],p[i+1],p[i+2],p[i+3])
        const length=Math.hypot(p[i+2]-p[i],p[i+3]-p[i+1])
        if(a.d<best.d)best={...a,heading:Math.atan2(p[i+2]-p[i],p[i+1]-p[i+3]),y:height(travel+a.t*length)}
        travel+=length
      }
      return best
    }).sort((a,b)=>a.d-b.d)
    const a=candidates[0]
    if(a.d>(q.p.subclass==='station'?14:46))continue
    const b=candidates.find(v=>Math.abs(v.y-a.y)<.2 && Math.abs(Math.cos(v.heading-a.heading))>.96 &&
      Math.hypot(v.x-a.x,v.z-a.z)>3 && Math.hypot(v.x-a.x,v.z-a.z)<8) ?? a
    const cx=(a.x+b.x)/2,cz=(a.z+b.z)/2
    if(stations.some(s=>Math.hypot(s.x-cx,s.z-cz)<60)) continue
    stations.push({x:cx,z:cz,y:a.y,heading:a.heading,half:Math.hypot(a.x-b.x,a.z-b.z)/2,
      name:String(q.p.name ?? q.p['name:en'] ?? 'Metro').slice(0,72)})
  }
  return stations
}

// Deck and tunnel dimensions are estimates. OSM layer is an ordering hint.
export function railLevel({p}: Source) {
  const layer = Number(p.layer) || 0
  if (p.brunnel === 'tunnel' || (p.brunnel !== 'bridge' && layer < 0)) return -8 - Math.min(5,Math.max(0,-layer-1))*6
  if (p.brunnel === 'bridge' || layer > 0) return 9 + Math.min(3,Math.max(0,layer-1))*5
  return 0
}

export function face(s: SolidBuilder, a: Point, b: Point, c: Point, d: Point, colour: RGB) {
  const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2], vx=d[0]-a[0], vy=d[1]-a[1], vz=d[2]-a[2]
  const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx, l=Math.hypot(nx,ny,nz)
  if (l < 1e-7) return
  const k = s.count
  for (const p of [a,b,c,d]) s.vert(...p,nx/l,ny/l,nz/l,colour)
  s.i.push(k,k+1,k+2,k,k+2,k+3)
}

/** Local axes along the rails and across them, with a linear grade. */
export function section(s: SolidBuilder, p: Float32Array, i: number) {
  const x=p[i], y=p[i+1], z=p[i+2], dx=p[i+3]-x, dy=p[i+4]-y, dz=p[i+5]-z
  const length = Math.hypot(dx,dz), ux=dx/length, uz=dz/length
  // Use the bisector at bends, so adjacent rings, walkway edges and rails
  // share an edge instead of exposing a wedge between straight segments.
  const normal = (j: number) => {
    if(j<0 || j+5>=p.length) return [-uz,ux]
    const tx=p[j+3]-p[j], tz=p[j+5]-p[j+2], l=Math.hypot(tx,tz)
    if (l<.001) return [-uz,ux]
    const u=tx/l, v=tz/l, scale=1/Math.max(.63,1+(ux*u+uz*v))
    if (ux*u+uz*v<.19) return [-uz,ux]
    return [(-uz-v)*scale, (ux+u)*scale]
  }
  const start = normal(i-3), end = normal(i+3)
  const at = (t: number, w: number, h: number): Point => {
    const f=Math.max(0,Math.min(1,t/length))
    return [x+t*ux+w*(start[0]+(end[0]-start[0])*f), y+dy*t/length+h, z+t*uz+w*(start[1]+(end[1]-start[1])*f)]
  }
  function band(w0:number,h0:number,w1:number,h1:number,colour:RGB,a=0,b=length) {
    face(s,at(a,w0,h0),at(a,w1,h1),at(b,w1,h1),at(b,w0,h0),colour)
  }
  function beam(w:number,width:number,h0:number,h1:number,col:RGB,a=0,b=length) {
    const l=w-width/2, r=w+width/2
    band(l,h0,l,h1,col,a,b); band(l,h1,r,h1,col,a,b); band(r,h1,r,h0,col,a,b); band(r,h0,l,h0,col,a,b)
    if (a>0) face(s,at(a,r,h0),at(a,l,h0),at(a,l,h1),at(a,r,h1),col)
    if (b<length) face(s,at(b,l,h0),at(b,r,h0),at(b,r,h1),at(b,l,h1),col)
  }
  return {at,band,beam,length,ux,uz}
}

function pier(s:SolidBuilder, cells:Raster, x:number,z:number, ux:number,uz:number, top:number, half:number) {
  const ring = (w:number,d:number,h:number) => {
    const bevel = .18
    return [[-w+bevel,-d],[w-bevel,-d],[w,-d+bevel],[w,d-bevel],[w-bevel,d],[-w+bevel,d],[-w,d-bevel],[-w,-d+bevel]]
      .map(([u,v]):Point=>[x-uz*u+ux*v,h,z+ux*u+uz*v])
  }
  let base = ring(.88,.9,-.22)
  cells.poly([base.flatMap(([a,,b])=>[a,b])], Cell.Solid)
  for (const [w,d,y] of [[.88,.9,.42],[.79,.81,.55],[.79,.81,top-2.45],[.95,.87,top-2.12],[half,1.15,top-.63],[half,1.15,top-.3]]) {
    const next=ring(w,d,y)
    for (let j=0;j<8;j++) face(s,base[j],base[(j+1)%8],next[(j+1)%8],next[j],concrete)
    base=next
  }
  for (const sign of [-1,1]) {
    const xx=x-uz*half*.68*sign, zz=z+ux*half*.68*sign
    s.beam(xx-ux*.7,zz-uz*.7,xx+ux*.7,zz+uz*.7,.71,top-.32,top+.12,dark)
  }
}

/** Keep the height profile and sleeper/pier phase in original tile metres
 * before cropping the line to a streamed chunk. */
export function railWorks(source: Source[], metres: (p:number[])=>number[], size:number, road:FlatBuilder,
  marks:FlatBuilder, lowMarks:FlatBuilder, hollow:{has(x:number,z:number):boolean}, cells:Raster,
  clear:(x:number,z:number)=>boolean, stations:MetroStation[]=[]) {
  const rails:RailLine[]=[], deck=new SolidBuilder(), cut=new FlatBuilder(), sleepers=new SolidBuilder()
  const profile=profiles(source)
  type Span = {ax:number;az:number;bx:number;bz:number;line:RailLine}
  const spans=new SegGrid<Span>()
  for (const r of source) {
    const kind = r.p.subclass==='subway' || r.p.subclass==='light_rail' || r.p.subclass==='monorail' ? 'metro' : r.p.subclass==='tram' ? 'tram' : 'rail'
    const pts=metres(r.pts), service=!!r.p.service
    const {length,height,level,breaks}=profile(r,pts)
    if(length<.1) continue
    for(const piece of clipLine(pts,0,0,size,size)) {
      const p=piece.pts, out:number[]=[]
      if (p.every((v,i)=>i%2===1 || v===size) || p.every((v,i)=>i%2===0 || v===size)) continue
      let d=piece.start
      for (let i=0;i+3<p.length;i+=2) {
        const dx=p[i+2]-p[i], dz=p[i+3]-p[i+1], l=Math.hypot(dx,dz)
        if(l<.001) continue
        const n=level==='ramp'?Math.ceil(l/5):1
        const steps=Array.from({length:n},(_,j)=>l*j/n)
        for(const split of breaks) if(split-d>.001 && d+l-split>.001 && steps.every(t=>Math.abs(t+d-split)>.001))steps.push(split-d)
        for(const t of steps.sort((a,b)=>a-b))out.push(p[i]+dx*t/l,height(d+t),p[i+1]+dz*t/l)
        d+=l
      }
      if(!out.length) continue
      out.push(p[p.length-2],height(d),p[p.length-1])
      const line:RailLine={kind,level,service,points:new Float32Array(out),start:piece.start}
      rails.push(line)
      if (!service && level!=='surface' && level!=='tunnel') for(let i=0;i+5<out.length;i+=3) {
        spans.add({ax:out[i],az:out[i+2],bx:out[i+3],bz:out[i+5],line})
      }
    }
  }
  for(const line of rails) {
    const {points:p,level,kind,service}=line
    if(level==='tunnel') continue // Interior geometry is built only near a tunnel camera.
    let dist=line.start
    for(let i=0;i+5<p.length;i+=3) {
      const {at,band,beam,length,ux,uz}=section(deck,p,i), tie=section(sleepers,p,i)
      const every=(pitch:number,fn:(t:number)=>void)=>{
        for(let t=(Math.ceil(dist/pitch-.5)+.5)*pitch-dist;t<length;t+=pitch) fn(t)
      }
      const y=(p[i+1]+p[i+4])*.5
      if (kind==='metro' && level==='ramp') {
        // Join the retaining wall to a proper headwall above the bore mouth.
        const a=p[i+1], b=p[i+4]
        const lip=Math.abs(a-BORE)<.001 && b<BORE-.001 ? 0 : Math.abs(b-BORE)<.001 && a<BORE-.001 ? length : undefined
        if(lip!==undefined) {
          const direction=lip===0?1:-1
          const slab=(lo:number,hi:number,bottom:number,top:number,col:RGB)=>{
            const start=lip-.25*direction,end=lip+.55*direction
            beam((lo+hi)/2,hi-lo,bottom,top,col,Math.min(start,end),Math.max(start,end))
            // End faces are usually suppressed where rail beams join a neighbour.
            face(deck,at(start,lo,bottom),at(start,hi,bottom),at(start,hi,top),at(start,lo,top),col)
            face(deck,at(start,hi,bottom),at(start,lo,bottom),at(start,lo,top),at(start,hi,top),col)
          }
          for(const side of [-1,1]) for(let j=0;j<7;j++) {
            const low=1.42+j*.53, high=low+.54
            const inside=Math.sqrt(Math.max(0,2.83**2-(low-1.49)**2))-.09, outside=3.28
            slab(side>0?inside:-outside,side>0?outside:-inside,low,high,concrete)
          }
          slab(-3.33,3.33,5.08,5.42,fascia)
          // Wing walls splay from the headwall back along the cutting.
          for(const side of [-1,1]) {
            const a=at(lip-direction*2.6,side*4.7,-.6), b=at(lip+direction*.1,side*3.3,1.2)
            const c=at(lip+direction*.1,side*3.3,5.08), d=at(lip-direction*2.6,side*4.7,1.6)
            face(deck,a,b,c,d,concrete); face(deck,b,a,d,c,concrete)
          }
        }
      }
      if (level==='surface' || (level==='ramp' && p[i+1]===0 && p[i+4]===0)) {
        if(kind!=='tram') {
          road.quad(p[i],p[i+2],p[i+3],p[i+5],3.4,rgb(0x857d73),Kind.Ballast,dist)
          every(.75,t=>{const [x,,z]=at(t,0,0);marks.quad(x+uz*1.25,z-ux*1.25,x-uz*1.25,z+ux*1.25,.24,dark,Kind.Plain)})
        }
        for(const w of [-.72,.72]) {
          const n=kind==='tram'?Math.ceil(length/4):1
          for(let j=0;j<n;j++) {
            const [x,,z]=at(j*length/n,w,0),[a,,b]=at((j+1)*length/n,w,0)
            const paint=kind==='tram' && hollow.has((x+a)/2,(z+b)/2) ? lowMarks : marks
            paint.quad(x,z,a,b,.07,steel,Kind.Plain)
          }
        }
      } else if(!service || y>0) {
        // A separate stencil aperture opens the ground depth sheet only on
        // the exposed part of a descent. The covered tube remains below it.
        if(y<.3 && y>BORE) {
          cut.quad(p[i],p[i+2],p[i+3],p[i+5],4.15,dark,Kind.Plain)
          for(const sign of [-1,1]) beam(sign*2.08,.22,-.32,1-Math.min(p[i+1],p[i+4]),concrete,-.1,length+.1)
        }
        if(y>BORE) {
          beam(0,4.35,-.65,-.18,concrete,-.12,length+.12)
          band(-1.72,-.16,1.72,-.16,dark)
          for (const sign of [-1,1]) {
            beam(sign*.72,.085,-.16,.025,steel,-.04,length+.04)
            // Replace the outer parapet at a platform, but retain it on the far side.
            const [mx,,mz]=at(length/2,0,0)
            const openings=stations.flatMap(s=>{
              const along=(s.x-mx)*ux+(s.z-mz)*uz, across=(s.z-mz)*ux-(s.x-mx)*uz
              const platformSide=s.half ? -Math.sign(across) : Math.sign(Math.sin(s.heading)*ux-Math.cos(s.heading)*uz)
              return Math.abs(y-s.y)<.8 && Math.abs(across)<4.5 && sign===platformSide ? [[along+length/2-32,along+length/2+32]] : []
            })
            let start=0
            for(const [a,b] of [...openings,[length,length]].sort((a,b)=>a[0]-b[0])) {
              const stop=Math.min(a,length)
              if(stop>start) {
                beam(sign*2.07,.21,-.5,.87,fascia,start,stop)
                beam(sign*2.07,.24,.87,.94,steel,start,stop)
              }
              start=Math.max(start,b)
            }
            if(sign<0) band(-1.58,-1.78,-1.94,-.63,concrete,-.1,length+.1)
            else band(1.94,-.63,1.58,-1.78,concrete,-.1,length+.1)
          }
          band(1.59,-1.78,-1.59,-1.78,concrete,-.1,length+.1)
          every(.76,t=>tie.beam(0,2.38,-.16,-.075,rgb(0x757373),t-.1,t+.1))
          every(3.2,t=>{for(const sign of [-1,1])beam(sign*2.18,.023,-.54,-.22,dark,t-.012,t+.012)})
        }
        if (y>5) every(24,t=>{
          const [x,h,z]=at(t,0,0)
          if(h<5.2) return
          // Parallel tracks share a pier on the median. Reserve the work for
          // one of the two centrelines, regardless of digitisation direction.
          let offset=0, best=7
          for(const other of spans.near(x,z,7)) {
            if(other.line===line || other.line.kind!==kind)continue
            const {ax,az,bx,bz}=other, len=Math.hypot(bx-ax,bz-az)
            if(Math.abs((bx-ax)*ux+(bz-az)*uz)<.94*len)continue
            const q=segDist(x,z,ax,az,bx,bz)
            if(q.d>2.9 && q.d<best) { best=q.d; offset=((q.z-z)*ux-(q.x-x)*uz)/2 }
          }
          if(offset*(Math.abs(ux)>Math.abs(uz)?ux:uz)<0) return
          for (const dt of [0,-3,3,-6,6,-9,9]) {
            if(t+dt<0 || t+dt>=length)continue
            const [a,b,c]=at(t+dt,offset,0)
            if(a<0 || c<0 || a>=size || c>=size || !clear(a,c)) continue
            pier(deck,cells,a,c,ux,uz,b-1.78,offset?Math.abs(offset)+1.08:1.55)
            return
          }
        })
      }
      dist+=length
    }
  }
  return {rails,viaduct:deck.solid(),cutting:cut.done(),sleepers:sleepers.solid()}
}

/** Segment rings, ledge, insulated fasteners and raceways. Only the inside
 * face of the tube is rendered; an underground track never draws on a street. */
export function tunnelWorks(lines: RailLine[], stations: MetroStation[], mouthOnly=false) {
  const walls=new SolidBuilder(), fixtures=new SolidBuilder(), sleepers=new SolidBuilder()
  const lamps:{x:number;y:number;z:number}[]=[]
  const drips:{x:number;y:number;z:number;fall:number}[]=[]
  const signs:Sign[]=[]
  // Forty faces keep the near-camera crown rounded without a separate mesh per ring.
  const n=40, radius=2.83, mid=1.49
  for(const line of lines) {
    if(line.service || (line.level!=='ramp' && line.level!=='tunnel'))continue
    const p=line.points
    let distance=line.start
    for(let i=0;i+5<p.length;i+=3) {
      const s=section(walls,p,i), lit=section(fixtures,p,i), tie=section(sleepers,p,i)
      const base=(p[i+1]+p[i+4])*.5
      if(base>BORE || (mouthOnly && (line.level!=='ramp' || base<BORE-2.6))) {distance+=s.length;continue}
      if(line.level==='ramp' && base> -7.3) {
        for(let t=.5;t<s.length;t+=1.17) {
          const [x,y,z]=s.at(t,((t*3.1)%1-.5)*4,3.38)
          drips.push({x,y,z,fall:2.9})
        }
      }
      // The service bore opens out on the platform side at a station.
      // For a twin bore the waiting area sits outside the pair.
      const platforms=stations.flatMap(site=>{
        if(site.y>=0 || Math.abs(site.y-base)>1.1) return []
        const [ax,,az]=s.at(0,0,0), dx=site.x-ax, dz=site.z-az
        const across=dz*s.ux-dx*s.uz, centre=dx*s.ux+dz*s.uz
        if(Math.abs(across)>5.5 || centre+32<0 || centre-32>s.length) return []
        const parallel=Math.abs(Math.sin(site.heading)*s.ux-Math.cos(site.heading)*s.uz)
        if(parallel<.91) return []
        const side=site.half ? -Math.sign(across || 1) : Math.sign(Math.cos(site.heading)*-s.uz+Math.sin(site.heading)*s.ux) || 1
        return [{centre,side,site}]
      })
      const platformAt=(a:number) => platforms.find(p=>Math.abs(p.centre-a)<32)
      const expansion=(at:number) => {
        const p=platformAt(at)
        return p ? p.side*Math.min(1,(32-Math.abs(at-p.centre))/3)*2.1 : 0
      }
      for (let a=0;a<s.length-.001;) {
        const index=Math.floor((distance+a+.001)/1.52), end=Math.min(s.length,(index+1)*1.52-distance)
        const seam=end<s.length-.001 ? Math.min(.016,(end-a)*.4) : 0
        const bend=(t:number, x:number)=>x+Math.max(0, Math.sign(x)*expansion(t))*x/radius
        for(let j=0;j<n;j++) {
          const theta=j*Math.PI*2/n,next=(j+1)*Math.PI*2/n
          const tint=.82+.17*(((index*23+j*7)%11+11)%11)/11
          const panel=concrete.map(c=>c*tint) as RGB
          const x=Math.cos(theta)*radius, y=mid+Math.sin(theta)*radius
          const xx=Math.cos(next)*radius, yy=mid+Math.sin(next)*radius
          const skin=(lo:number,hi:number,c:RGB) => face(walls,s.at(lo,bend(lo,x),y),s.at(lo,bend(lo,xx),yy),
            s.at(hi,bend(hi,xx),yy),s.at(hi,bend(hi,x),y),c)
          skin(a,end-seam,panel)
          if(seam)skin(end-seam,end,dark)
          if(end-a>.29 && (j%3===0 || j%3===1)) {
            // Recesses for handling anchors, staggered between adjacent rings.
            const u=a+(end-a)*(index%2?.32:.71), w=bend(u,(x+xx)*.497), h=mid+(y+yy-2*mid)*.497
            const tx=xx-x,ty=yy-y, length=Math.hypot(tx,ty)
            s.band(w-tx/length*.023,h-ty/length*.023,w+tx/length*.023,h+ty/length*.023,rgb(0x898276),u-.029,u+.029)
          }
        }
        a=end
      }
      s.beam(0,4.87,-.57,-.23,dark)
      // Centre invert drainage channel, visible between the sleepers.
      s.beam(0,.52,-.245,-.218,rgb(0x2e2c29))
      for(const sign of [-1,1]) {
        s.beam(sign*.72,.087,-.2,.025,steel)
        s.beam(sign*.72,.104,-.219,-.186,rgb(0x716359))
        s.beam(sign*2.08,.96,-.24,.32,fascia)
        s.beam(sign*2.47,.049,.58,.64,dark)
        s.beam(sign*2.46,.063,1.22,1.28,steel)
        s.beam(sign*2.63,.068,1.38,1.45,dark)
        s.beam(sign*2.66,.054,1.52,1.57,steel)
        s.beam(sign*2.53,.042,1.47,1.51,dark)
        s.beam(sign*2.46,.095,.33,.355,steel)
        s.beam(sign*1.80,.028,.317,.324,rgb(0x655d51))
      }
      for (const {centre,side,site} of platforms) {
        const a=Math.max(0,centre-29),b=Math.min(s.length,centre+29)
        if(b-a<.02) continue
        s.beam(side*2.89,2.60,.32,1,fascia,a,b)
        s.beam(side*1.78,.24,.997,1.017,rgb(0xc9a735),a,b)
        s.beam(side*4.12,.11,1,2.97,concrete,a,b)
        for(let t=centre-24;t<=centre+24;t+=8) if(t>=a && t<b) {
          const [x,y,z]=s.at(t,side*4.053,2.45)
          signs.push({x,y,z,nx:side*s.uz,nz:-side*s.ux,text:site.name,h:.47,max:4.7,tint:.1})
          lit.beam(side*3.1,.19,3.10,3.16,fascia,t-.66,t+.66)
          const [lx,ly,lz]=s.at(t,side*3.3,3.02)
          lamps.push({x:lx,y:ly,z:lz})
          if(Math.abs(t-centre)===8) {
            s.beam(side*3.73,.46,1.43,1.49,steel,t-1.10,t+1.10)
            s.beam(side*3.95,.08,1.48,1.91,steel,t-1.10,t+1.10)
            for(const q of [-.90,.90])s.beam(side*3.76,.13,1,1.47,dark,t+q-.065,t+q+.065)
          }
        }
      }
      for(let t=(Math.ceil(distance/.76-.5)+.5)*.76-distance;t<s.length;t+=.76) {
        const sleeperIndex=Math.round((distance+t)/.76)
        const wear=.68+.10*((Math.imul(sleeperIndex,1103515245)>>>16)&255)/255
        const sleeper=concrete.map(c=>c*wear) as RGB
        tie.beam(0,2.24,-.24,-.09,sleeper,t-.108,t+.108)
        for(const sign of [-1,1]) {
          s.beam(sign*.72,.29,-.09,-.064,dark,t-.09,t+.09)
          for(const w of [-.092,.092]) {
            s.beam(sign*.72+w,.044,-.066,-.025,steel,t-.059,t+.055)
            s.beam(sign*.72+w,.035,-.026,-.008,dark,t-.02,t+.021)
          }
        }
      }
      // Alternate the fixture side so light pools zig-zag down the bore.
      for(let k=Math.ceil(distance/8-.5); ;k++) {
        const t=k*8+4-distance
        if(t>=s.length) break
        const side=k%2?1:-1
        lit.beam(side*2.01,.22,3.04,3.10,fascia,t-.55,t+.55)
        s.beam(side*2.01,.3,3.10,3.21,dark,t-.59,t+.59)
        const [x,y,z]=s.at(t,side*1.85,2.97)
        lamps.push({x,y,z})
      }
      for(let t=(Math.ceil(distance/2.5-.5)+.5)*2.5-distance;t<s.length;t+=2.5) {
        for(const sign of [-1,1]) {
          s.beam(sign*2.55,.14,.42,1.55,steel,t-.032,t+.032)
          s.beam(sign*2.42,.19,1.16,1.20,dark,t-.067,t+.067)
          s.beam(sign*1.72,.035,.329,.344,rgb(0x99926c),t-.59,t+.59)
        }
      }
      // Cable trays, junction boxes and drainage covers are fixed to the bore,
      // rather than to individual tiles, so their spacing stays stable at seams.
      for(let t=(Math.ceil(distance/12-.5)+.5)*12-distance;t<s.length;t+=12) {
        s.beam(2.57,.20,1.34,1.63,fascia,t-.17,t+.17)
        s.beam(2.55,.22,1.36,1.60,dark,t-.14,t+.14)
        s.beam(2.52,.028,1.40,1.56,steel,t-.09,t-.065)
        s.beam(-1.94,.30,.323,.332,dark,t-.32,t+.32)
        for(let k=-2;k<=2;k++)s.beam(-1.94,.25,.332,.337,steel,t+k*.105-.012,t+k*.105+.012)
      }
      distance+=s.length
    }
  }
  return {walls:walls.solid(),fixtures:fixtures.solid(),sleepers:sleepers.solid(),lamps,drips,signs}
}
