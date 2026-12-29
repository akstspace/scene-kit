import { RAIL_BORE, type MetroStation, type RailLine } from './types'
import { segDist } from './shapes'

export interface RailPoint { x:number; y:number; z:number }
export interface RailPose extends RailPoint { heading:number; pitch:number }
export interface MetroCar extends RailPose { id:string; speed:number; cab:'front'|'middle'|'rear'; doors:number; travel:number; dwell?:number }
export interface Route {
  points: RailPoint[]; distances: number[]; length:number; seed:number; direction:number; stops:{d:number;side:number}[]
  /** True only when the two ends of the loaded track join at grade. */
  loop?:boolean
  /** Distance and completed stops added before the original timetable origin. */
  shift?:number; priorStops?:number
}
const CAR=17.8, COUNT=3
const random = (seed:number) => {
  let x = Math.imul(seed ^ (seed >>> 16),0x7feb352d)
  x = Math.imul(x ^ (x >>> 15),0x846ca68b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}
const distance = (a:RailPoint,b:RailPoint) => Math.hypot(b.x-a.x,b.z-a.z)
const order = (a:RailPoint,b:RailPoint) => a.x-b.x || a.z-b.z || a.y-b.y
const point = (p:Float32Array,i:number):RailPoint => ({x:p[i],y:p[i+1],z:p[i+2]})
const wrap = (d:number,length:number) => d-Math.floor(d/length)*length

function closed(points:RailPoint[]) {
  if(points.length<5)return false
  const a=points.at(-2)!, b=points.at(-1)!, c=points[0], d=points[1]
  if(distance(b,c)>1.3 || Math.abs(b.y-c.y)>.25)return false
  // Avoid folding a terminus back onto itself or closing a switch at a crossing.
  const dot=(c.x-a.x)*(d.x-c.x)+(c.z-a.z)*(d.z-c.z)
  return dot>.54*distance(a,c)*distance(c,d)
}

function route(points: RailPoint[]): Route {
  const loop=closed(points)
  if(loop)points[points.length-1]=points[0]
  const distances=[0]
  for(let i=1;i<points.length;i++) distances.push(distances[i-1]+distance(points[i-1],points[i]))
  const {x,z}=points[0]
  const seed=Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663)
  return {points,distances,length:distances.at(-1)!,seed,direction:random(seed)<.5?-1:1,stops:[],loop}
}

const along = (r:Route,d:number) => r.direction>0 ? d : r.length-d

/** Use shared edges, including elevation, so crossings and stacked lines cannot
 * inherit one another's timetable. A merge can keep only one clock; prefer
 * the longest overlap. A fully evicted route starts fresh when reloaded. */
function retainSchedules(previous:Route[], current:Route[]) {
  type Edge={route:Route;at:number;other:RailPoint;sign:number}
  const edges=new Map<string,Edge[]>()
  const matches=new Map<Route,{old:Route;before:number;after:number}>()
  const key=(p:RailPoint)=>`${p.x},${p.y},${p.z}`
  for(const route of previous)for(let i=0;i<route.points.length;i++) {
    const id=key(route.points[i]), bin=edges.get(id)??[]
    for(const sign of [-1,1]) {
      const other=route.points[i+sign]
      if(other)bin.push({route,at:route.distances[i],other,sign})
    }
    edges.set(id,bin)
  }
  // Joining across quantised tile boundaries can replace one endpoint. Use
  // the unchanged end as the distance reference, with the same seam tolerance
  // as the join. Short edges require an exact match to avoid switch ambiguity.
  function find(a:RailPoint,b:RailPoint,length:number) {
    const bin=edges.get(key(a))
    if(!bin)return
    return bin.find(e=>order(e.other,b)===0) ?? (length>3 ? bin.find(e=>
      distance(e.other,b)<=1.3 && Math.abs(e.other.y-b.y)<=.25) : undefined)
  }
  for(const r of current) {
    const overlaps=new Map<Route,{length:number;before:number;after:number;direction:number}>()
    for(let i=1;i<r.points.length;i++) {
      const a=r.points[i-1], b=r.points[i], length=distance(a,b)
      const forward=find(a,b,length), edge=forward??find(b,a,length)
      if(!edge)continue
      const sign=forward?1:-1, mid=(r.distances[i-1]+r.distances[i])/2
      const old=edge.route, direction=old.direction*sign*edge.sign
      const overlap=overlaps.get(old)??{length:0,before:0,after:0,direction}
      if(direction!==overlap.direction)continue
      overlap.length+=length
      overlap.before+=along(old,edge.at+edge.sign*length/2)*length
      overlap.after+=(direction>0?mid:r.length-mid)*length
      overlaps.set(old,overlap)
    }
    let best=0
    for(const [old,o] of overlaps)if(o.length>best) {
      best=o.length
      r.direction=o.direction
      r.seed=old.seed
      matches.set(r,{old,before:o.before/best,after:o.after/best})
    }
  }
  return matches
}

/** Join cropped polylines at their ends only. A crossing, yard or switch is
 * not a licence to jump onto the other track. Quantisation differs between
 * vector tiles by up to about a metre. */
export function routes(lines:RailLine[], left:boolean, stations:MetroStation[]=[], previous:Route[]=[]) {
  const paths=lines.filter(l=>l.kind==='metro' && !l.service).map(({points:p})=>{
    const a:RailPoint[]=[]
    for (let i=0;i<p.length;i+=3) {
      const q=point(p,i)
      if(!a.length || distance(a.at(-1)!,q)>.005) a.push(q)
    }
    if (a.length && order(a[0],a.at(-1)!)>0) a.reverse()
    return a
  }).filter(a=>a.length>=2).sort((a,b)=>order(a[0],b[0]) || order(a.at(-1)!,b.at(-1)!))
  const ends = new Map<string,{path:RailPoint[]; reverse:boolean}[]>()
  for(const path of paths)for(const reverse of [false,true]) {
    const p=reverse?path.at(-1)!:path[0], key=`${Math.floor(p.x/2)},${Math.floor(p.z/2)}`
    const bin=ends.get(key)??[];bin.push({path,reverse});ends.set(key,bin)
  }
  const used=new Set<RailPoint[]>(), out:Route[]=[]
  for(const path of paths) {
    if(used.has(path))continue
    used.add(path)
    const points=path.slice()
    for(let end=0;end<2;end++) {
      for(;;) {
        if(closed(points))break
        const a=points.at(-2)!, b=points.at(-1)!, len=distance(a,b)
        let next:RailPoint[]|undefined, backwards=false, best=Infinity
        for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++) {
          const bin=ends.get(`${Math.floor(b.x/2)+i},${Math.floor(b.z/2)+j}`)
          if(!bin) continue
          for(const {path:p,reverse} of bin) {
            if(used.has(p))continue
            const c=reverse?p.at(-1)!:p[0], d=reverse?p.at(-2)!:p[1], gap=distance(b,c)
            if(gap>1.3 || Math.abs(b.y-c.y)>.25)continue
            const alignment=((b.x-a.x)*(d.x-c.x)+(b.z-a.z)*(d.z-c.z))/(len*distance(c,d))
            if(alignment<.54 || gap+1-alignment>=best)continue
            next=p;backwards=reverse;best=gap+1-alignment
          }
        }
        if(!next)break
        used.add(next)
        const tail=backwards?next.slice().reverse():next
        for(let i=1;i<tail.length;i++)if(distance(points.at(-1)!,tail[i])>.005)points.push(tail[i])
      }
      points.reverse()
    }
    if(order(points[0],points.at(-1)!)>0)points.reverse()
    const track=route(points)
    if(track.length>CAR*COUNT+6)out.push(track)
  }
  const retained=previous.length?retainSchedules(previous,out):undefined
  // Where both tracks are mapped, operate them in opposite directions.
  for(const track of out) {
    if(retained?.has(track))continue
    const a=railPose(track,track.length*.5), dx=Math.sin(a.heading), dz=-Math.cos(a.heading)
    let best=8
    for(const other of out)if(other!==track)for(let i=1;i<other.points.length;i++) {
      const p=other.points[i-1], q=other.points[i], b=segDist(a.x,a.z,p.x,p.z,q.x,q.z)
      if(b.d<2.7 || b.d>=best || Math.abs(a.y-p.y-(q.y-p.y)*b.t)>1.5)continue
      if(Math.abs((q.x-p.x)*dx+(q.z-p.z)*dz)<.94*distance(p,q))continue
      best=b.d
      track.direction=retained?.has(other) ? -other.direction*Math.sign((q.x-p.x)*dx+(q.z-p.z)*dz)
        : ((b.z-a.z)*dx-(b.x-a.x)*dz>0)===left?1:-1
    }
  }
  for(const r of out) {
    for(const s of stations) {
      let best=5.5, stop=0, side=0
      for(let i=1;i<r.points.length;i++) {
        const p=r.points[i-1],q=r.points[i], b=segDist(s.x,s.z,p.x,p.z,q.x,q.z),l=distance(p,q)
        if(b.d>=best || Math.abs(s.y-p.y-(q.y-p.y)*b.t)>1 || Math.abs((q.x-p.x)*Math.sin(s.heading)-(q.z-p.z)*Math.cos(s.heading))<.94*l)continue
        best=b.d
        const d=r.distances[i-1]+l*b.t
        stop=(r.direction>0?d:r.length-d)+CAR
        const platformSide = s.half ? (b.z-s.z)*(q.x-p.x)-(b.x-s.x)*(q.z-p.z)
          : Math.cos(s.heading)*(p.z-q.z)+Math.sin(s.heading)*(q.x-p.x)
        side=Math.sign(platformSide*r.direction)
      }
      if(r.loop) {
        if(side && r.length>130)r.stops.push({d:wrap(stop,r.length),side})
      } else if(stop>2.5*CAR && stop<r.length-CAR*.5) r.stops.push({d:stop,side})
    }
    r.stops.sort((a,b)=>a.d-b.d)
    r.stops=r.stops.filter((q,i,a)=>!i || q.d-a[i-1].d>130)
    if(r.loop && r.stops.length>1 && r.stops[0].d+r.length-r.stops.at(-1)!.d<=130)r.stops.pop()
    const match=retained?.get(r)
    if(match) {
      // Anchor at the centre of shared track. A newly discovered stop inside
      // the overlap necessarily changes timing on one side of that stop.
      const {old,before,after}=match
      r.shift=(old.shift??0)+(after-before)
      const count=(track:Route,d:number)=>track.stops.filter(s=>s.d<d-.001).length
      r.priorStops=(old.priorStops??0)+count(r,after)-count(old,before)
    }
  }
  return out
}

function sample(r:Route,s:number) {
  if(r.loop)s=wrap(s,r.length)
  const {distances:d,points:p}=r
  let lo=0, hi=d.length-1
  while (hi-lo>1) { const mid=(hi+lo)>>1; if(d[mid]>s)hi=mid;else lo=mid }
  const a=p[lo], b=p[hi], t=Math.max(0,Math.min(1,(s-d[lo])/(d[hi]-d[lo])))
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t}
}

export function railPose(r:Route,s:number,direction=1): RailPose {
  // Align each rigid carriage between its bogies, including on a grade.
  if(r.loop)s=wrap(s,r.length)
  const a=sample(r,s-5.8*direction), b=sample(r,s+5.8*direction)
  const centre=r.loop || s>5.8 && s<r.length-5.8 ? {x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2} : sample(r,s)
  return {...centre,heading:Math.atan2(b.x-a.x,a.z-b.z),pitch:Math.atan2(b.y-a.y,distance(a,b))}
}

/** Absolute clock, independent of frame rate, camera, and the traffic RNG. */
export function departures(r:Route,time:number,seed:number): MetroCar[] {
  const salt=r.seed^seed, speed=12+random(salt+1)*6, spacing=320+random(salt+2)*220
  const approach=54, dwell=5, delay=approach*2+speed*dwell
  const shift=r.shift??0, offset=time*speed+random(salt+3)*spacing+shift+(r.priorStops??0)*delay, cars:MetroCar[]=[]
  // On rings the *same* consists come back. Start a lap at the beginning of
  // braking for the first stop so a dwell can straddle the polyline seam.
  const period=r.length+r.stops.length*delay, origin=r.stops.length?r.stops[0].d-approach:0
  const first=r.loop?0:Math.floor(-offset/spacing)-1
  const last=r.loop?Math.max(1,Math.floor(period/spacing))-1:Math.ceil((period+CAR*COUNT-offset)/spacing)
  for(let i=first;i<=last;i++) {
    let head:number, laps=0
    if(r.loop) {
      const clock=offset+i*period/(last+1)-origin
      laps=Math.floor(clock/period)
      head=origin+clock-laps*period
    } else head=offset+i*spacing+(random(salt+Math.imul(i,47017)+7)-.5)*spacing*.28
    let v=speed, doors=0, dwellAt:number|undefined
    for(const stop of r.stops) {
      const elapsed=head-stop.d+approach
      if(elapsed<0)break
      if(elapsed>4*approach+dwell*speed) {head-=delay;continue}
      // Integrate linear deceleration, a dwell and its mirror image.
      const exit=elapsed-2*approach-dwell*speed
      const phase=Math.min(0,elapsed-2*approach)+Math.max(0,exit)
      head=stop.d+phase*Math.abs(phase)/(4*approach)
      v=speed*Math.abs(phase)/(2*approach)
      if(!phase) { dwellAt=(elapsed-2*approach)/speed; doors=stop.side*Math.min(1,dwellAt,-exit/speed) }
      break
    }
    for(let j=0;j<COUNT;j++) {
      const d=head-j*CAR
      if(!r.loop && (d<CAR/2 || d>r.length-CAR/2))continue
      cars.push({...railPose(r,along(r,d),r.direction),id:`${r.seed}:${i}:${j}`,speed:v,doors,dwell:dwellAt,travel:d+laps*r.length-shift,cab:j===0?'front':j===COUNT-1?'rear':'middle'})
    }
  }
  return cars
}

export function nearestTrack(lines:RailLine[], x:number,z:number, tunnel=false, radius=Infinity, eyeY?:number) {
  let best: (RailPose & {distance:number;line:RailLine})|undefined
  for(const line of lines) {
    if(line.service || (tunnel && (line.kind!=='metro' || (line.level!=='tunnel' && line.level!=='ramp'))))continue
    const p=line.points
    for(let i=0;i+5<p.length;i+=3) {
      const a=point(p,i),b=point(p,i+3), q=segDist(x,z,a.x,a.z,b.x,b.z)
      if(q.d>=radius)continue
      const y=a.y+(b.y-a.y)*q.t
      if(tunnel && (y>RAIL_BORE || (eyeY!==undefined && (eyeY<y-.2 || eyeY>y+4.4))))continue
      radius=q.d
      best={x:q.x,z:q.z,y,heading:Math.atan2(b.x-a.x,a.z-b.z),pitch:Math.atan2(b.y-a.y,distance(a,b)),distance:q.d,line}
    }
  }
  return best
}
