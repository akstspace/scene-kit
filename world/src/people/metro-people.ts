import type { MetroCar } from '../world/rail-network'
import type { MetroStation } from '../world/types'
import type { Steps } from './steps'

export interface TransitPose { id:string; x:number; y:number; z:number; heading:number; speed:number; seated:boolean; fade?:number }

const clamp01 = (v:number) => Math.max(0, Math.min(1, v))
const fadeAt = (d:number) => clamp01((66-d)/12)

/** Transit walks on a carriage floor and platform, not the terrain below. */
export function transitFloor(steps:Steps, height:number) {
  for(const foot of steps.feet) {foot.y=height;foot.fromY=height}
}

function hash(text:string) {
  let n = 2166136261
  for (const ch of text) n = Math.imul(n ^ ch.charCodeAt(0), 16777619)
  return (n >>> 0) / 4294967296
}

/** Small deterministic visual cast. Door crossings occur only while a stopped
 * train's doors are open, and follow the timetable even when film time seeks.
 * Waiting passengers belong to stations, seated riders to cars; both fade in
 * with distance instead of popping at the cast boundary. */
export function transitPoses(cars:readonly MetroCar[], x:number, z:number, passengers=true, stations:readonly MetroStation[]=[]):TransitPose[] {
  const out:TransitPose[]=[]
  const nearby=cars.filter(c=>Math.hypot(c.x-x,c.z-z)<65).slice().sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)||a.id.localeCompare(b.id))
  const place=(c:MetroCar, id:string, across:number, along:number, heading:number, speed:number, seated:boolean) => {
    const sn=Math.sin(c.heading), cs=Math.cos(c.heading)
    const px=c.x+across*cs-along*sn, pz=c.z+across*sn+along*cs
    out.push({id,x:px,y:c.y+1.02,z:pz,heading,speed,seated,fade:fadeAt(Math.hypot(px-x,pz-z))})
  }
  for(const c of nearby) {
    // Cab seat sits forward of the solid partition, inside the windscreen.
    if(c.cab==='front' && out.length<20) place(c,`${c.id}:driver`,.28,-7.94,c.heading,0,true)
    // Seated riders: the same figures stay in the same seats for a given car.
    if(passengers && out.length<20) {
      const seats:number[]=[]
      for(let i=0;i<3;i++) if(hash(`${c.id}:seat${i}`)<.55) seats.push(i)
      for(const i of seats) {
        if(out.length>=20) break
        const along=[-6.2,-2.4,2.8][i], across=(hash(`${c.id}:side${i}`)<.5?-1:1)*1.02
        place(c,`${c.id}:seat${i}`,across,along,c.heading,0,true)
      }
    }
    if(!passengers || c.dwell===undefined || Math.abs(c.doors)<.8 || c.speed>.01)continue
    const side=Math.sign(c.doors), t=c.dwell
    // Alighting first, then boarding; one actor per door, no opposing traffic.
    for(const [door,offset] of [[-4.65,0],[0,.25],[4.65,.5]]) {
      if(out.length>=20)break
      const u=(t-.8-offset)/3.4
      if(u<0 || u>1)continue
      const leaving=door!==0, across=side*(leaving?.75+1.85*u:2.6-1.85*u)
      place(c,`${c.id}:${door}`,across,door,c.heading+(leaving?side:-side)*Math.PI/2,.55,false)
    }
  }
  if(passengers) for(const s of stations) {
    const d0=Math.hypot(s.x-x,s.z-z)
    if(d0>=65 || out.length>=20) continue
    const sn=Math.sin(s.heading), cs=Math.cos(s.heading)
    const sides = s.half ? [-1,1] : [1]
    for(const side of sides) {
      if(out.length>=20) break
      const edge = (s.half || 0) + 1.58
      const standing = (id:string, across:number, along:number, heading:number, seated:boolean) => {
        if(out.length>=20) return
        const px=s.x+across*cs-along*sn, pz=s.z+across*sn+along*cs
        out.push({id,x:px,y:s.y+.95,z:pz,heading,speed:0,seated,fade:fadeAt(Math.hypot(px-x,pz-z))})
      }
      const faceTrack = s.heading - side*Math.PI/2
      standing(`${s.name}:${side}:wait0`, side*(edge+1.05), -5-hash(s.name+side)*4, faceTrack, false)
      standing(`${s.name}:${side}:wait1`, side*(edge+1.35), 4+hash(s.name+side+'b')*5, faceTrack, false)
      if(s.baySpacing && hash(s.name+side+':bench')<.7) standing(`${s.name}:${side}:bench`, side*(edge+2.72), 2.5*s.baySpacing, faceTrack, true)
    }
  }
  return out
}
