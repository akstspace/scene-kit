import { Cls, RAIL_BORE } from './world/types'
import type { Roads } from './world/roads'
import type { MetroStation, RailLine } from './world/types'
import type { MetroCar } from './world/rail-network'

export function drawRails(c: CanvasRenderingContext2D, lines:RailLine[], cars:MetroCar[], x:number, z:number, k:number, stations:MetroStation[]=[]) {
  c.save()
  c.lineJoin='round'
  for(const buried of [true,false]) for(const line of lines) {
    const {points:p,kind,level,service}=line
    if(level!=='ramp' && (level==='tunnel')!==buried)continue
    const metro=kind==='metro', width=service?2:metro?5:3.5
    c.beginPath()
    let drawing=false, hasSegments=false
    for(let i=3;i<p.length;i+=3) {
      if(level==='ramp' && ((p[i-2]+p[i+1])*.5<RAIL_BORE)!==buried) { drawing=false; continue }
      if(!drawing)c.moveTo((p[i-3]-x)*k,(p[i-1]-z)*k)
      c.lineTo((p[i]-x)*k,(p[i+2]-z)*k)
      drawing=hasSegments=true
    }
    if(!hasSegments)continue
    c.setLineDash(buried?[9,7]:[])
    c.lineCap=buried?'butt':'round'
    c.strokeStyle=level==='bridge'?'#392650':'#fff9ed';c.lineWidth=width+2.6;c.stroke()
    c.strokeStyle=metro?(buried?'#8256af':'#762aa1'):kind==='tram'?'#13766d':'#404b51'
    c.lineWidth=width;c.stroke()
    if(!metro && !buried && !service) { c.setLineDash([5,6]);c.lineWidth=1.6;c.strokeStyle='#fff9ed';c.stroke() }
  }
  c.setLineDash([])
  for(const s of stations) {
    c.beginPath();c.arc((s.x-x)*k,(s.z-z)*k,10,0,Math.PI*2)
    c.fillStyle='#fffef9';c.fill();c.strokeStyle='#692092';c.lineWidth=4;c.stroke()
  }
  for(const car of cars)if(car.cab==='front') {
    c.save();c.translate((car.x-x)*k,(car.z-z)*k);c.rotate(car.heading)
    c.beginPath();c.moveTo(0,-12);c.lineTo(7,6);c.lineTo(0,3);c.lineTo(-7,6);c.closePath()
    c.strokeStyle='#ffffff';c.lineWidth=3;c.stroke();c.fillStyle=car.y< -1?'#613d86':'#d11c6d';c.fill();c.restore()
  }
  c.restore()
}

const INK: Partial<Record<Cls, [string, number]>> = {
  [Cls.Motorway]: ['#c98a5a', 9], [Cls.Trunk]: ['#d3a06c', 8], [Cls.Primary]: ['#e2bd7f', 7.5], [Cls.Secondary]: ['#efd9a0', 7],
  [Cls.Cycleway]: ['#b0644f', 2.2], [Cls.Footway]: ['#a39e8f', 1.4], [Cls.Path]: ['#a39e8f', 1.4], [Cls.Steps]: ['#a39e8f', 1.4], [Cls.Track]: ['#a08f6c', 2], [Cls.Pedestrian]: ['#e6ded0', 4.5],
}

/** Heading-up street map with the ground already covered. */
export function drawMap(c: CanvasRenderingContext2D, roads: Roads, x: number, z: number, heading: number, trail: number[], radius: number, rail?:{lines:RailLine[]; cars:MetroCar[]; stations:MetroStation[]}) {
  const W = c.canvas.width, k = W / 2 / radius
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.fillStyle = '#d9d6c8'
  c.fillRect(0, 0, W, W)
  c.translate(W / 2, W / 2)
  c.rotate(-heading)
  c.lineCap = 'round'
  c.fillStyle = '#9dbccb'
  c.beginPath()
  for (const w of roads.water(x, z, radius * 1.1)) {
    for (let i = 0; i < w.p.length; i += 2) c[i ? 'lineTo' : 'moveTo']((w.x + w.p[i] - x) * k, (w.z + w.p[i + 1] - z) * k)
    c.closePath()
  }
  c.fill('evenodd')
  const by = new Map<string, [number, Path2D]>()
  for (const s of roads.within(x, z, radius * 1.1)) {
    const [col, w] = INK[s.cls] ?? ['#ffffff', 5.5]
    let e = by.get(col)
    if (!e) by.set(col, (e = [w, new Path2D()]))
    e[1].moveTo((s.ax - x) * k, (s.az - z) * k)
    e[1].lineTo((s.bx - x) * k, (s.bz - z) * k)
  }
  for (const [col, [w, p]] of [...by].sort((a, b) => a[1][0] - b[1][0])) { c.strokeStyle = col; c.lineWidth = Math.max(2, w * k * 1.1); c.stroke(p) }
  if(rail) drawRails(c,rail.lines,rail.cars,x,z,k,rail.stations)
  if (trail.length > 2) {
    c.strokeStyle = '#1b4588'; c.lineWidth = 6; c.lineJoin = 'round'
    c.beginPath()
    for (let i = Math.max(0, trail.length - 1200); i < trail.length; i += 2) c.lineTo((trail[i] - x) * k, (trail[i + 1] - z) * k)
    c.lineTo(0, 0)
    c.stroke()
  }
  c.save()
  c.fillStyle = '#1b2127'; c.font = '800 26px Overpass, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.translate(0, -W / 2 + 26); c.rotate(heading); c.fillText('N', 0, 2)
  c.restore()
  c.rotate(heading)
  c.beginPath(); c.moveTo(0, -20); c.lineTo(14, 16); c.lineTo(0, 8); c.lineTo(-14, 16); c.closePath()
  c.fillStyle = '#f2b632'; c.strokeStyle = '#1b2127'; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke(); c.fill()
}
