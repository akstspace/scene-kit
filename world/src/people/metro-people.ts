import type { MetroCar } from '../world/rail-network'
import type { Steps } from './steps'

export interface TransitPose { id:string; x:number; y:number; z:number; heading:number; speed:number; seated:boolean }

/** Transit walks on a carriage floor and platform, not the terrain below. */
export function transitFloor(steps:Steps, height:number) {
  for(const foot of steps.feet) {foot.y=height;foot.fromY=height}
}

/** Small deterministic visual cast. Door crossings occur only while a stopped
 * train's doors are open, and follow the timetable even when film time seeks. */
export function transitPoses(cars:readonly MetroCar[], x:number, z:number, passengers=true):TransitPose[] {
  const out:TransitPose[]=[]
  const nearby=cars.filter(c=>Math.hypot(c.x-x,c.z-z)<65).slice().sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)||a.id.localeCompare(b.id))
  const place=(c:MetroCar, id:string, across:number, along:number, heading:number, speed:number, seated:boolean) => {
    const sn=Math.sin(c.heading), cs=Math.cos(c.heading)
    out.push({id,x:c.x+across*cs-along*sn,y:c.y+1.02,z:c.z+across*sn+along*cs,heading,speed,seated})
  }
  for(const c of nearby) {
    // Cab seat sits forward of the solid partition, inside the windscreen.
    if(c.cab==='front' && out.length<8) place(c,`${c.id}:driver`,.28,-7.94,c.heading,0,true)
    if(!passengers || c.dwell===undefined || Math.abs(c.doors)<.8 || c.speed>.01)continue
    const side=Math.sign(c.doors), t=c.dwell
    // Alighting first, then boarding; one actor per door, no opposing traffic.
    for(const [door,offset] of [[-4.65,0],[0,.25],[4.65,.5]]) {
      if(out.length>=8)break
      const u=(t-.8-offset)/3.4
      if(u<0 || u>1)continue
      const leaving=door!==0, across=side*(leaving?.75+1.85*u:2.6-1.85*u)
      place(c,`${c.id}:${door}`,across,door,c.heading+(leaving?side:-side)*Math.PI/2,.55,false)
    }
  }
  return out
}
