import * as THREE from 'three'
import { metroAxle, metroBody, metroDoor, METRO_DOORS } from '../meshes/metro'
import { coat, town, exteriorCoat } from '../meshes/vehicles/coat'
import { departures, nearestTrack, routes, type MetroCar, type Route } from './rail-network'
import { RAIL_BORE, type MetroStation, type RailLine } from './types'

const MAX_CARS = 48
const PALETTE: Record<string,number> = { in:0x842797, th:0x9c202d, ae:0x1767ad, fr:0x428e83, us:0x353c47, jp:0x23756e }
const kinds = ['front','middle','rear'] as const
const cityReflection={value:.58}
const railWeather={uRailWetness:{value:0},uRailRain:{value:0},uRailSnowCover:{value:0}}

/** Use the shared coat, with an explicit weather exposure per carriage. */
function metroFinish() {
  const finish=coat.clone()
  finish.onBeforeCompile=(shader,renderer)=>{
    coat.onBeforeCompile(shader,renderer)
    shader.uniforms.uTown=cityReflection
    shader.uniforms.uExteriorCoat=exteriorCoat
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute vec3 railFinish; flat varying vec3 vRailFinish;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvRailFinish=railFinish;')
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nflat varying vec3 vRailFinish;')
      .replace('uniform float uNight, uTown, uExteriorCoat, uWetness;', 'uniform float uNight, uTown, uExteriorCoat, uRailWetness;')
      .replace('uniform float uSnowCover, uTime, uRain;', `uniform float uRailSnowCover, uTime, uRailRain;
        #define uWetness (uRailWetness*vRailFinish.x)
        #define uRain (uRailRain*vRailFinish.y)
        #define uSnowCover (uRailSnowCover*vRailFinish.y)`)
    Object.assign(shader.uniforms,railWeather)
  }
  finish.customProgramCacheKey=()=> 'rail-coat'
  return finish
}

export class Metro {
  readonly group = new THREE.Group()
  readonly cars: MetroCar[] = []
  readonly stations: MetroStation[] = []
  lines: RailLine[] = []
  paths: Route[] = []
  enabled = true
  seed = 0
  private readonly chunks = new Map<string,{lines:RailLine[];stations:MetroStation[]}>()
  private dirty = false
  // Match main.ts: film preloading can deliver chunks in any order before
  // lockScene. Always derive its clock from the complete sorted geometry.
  private readonly query = new URLSearchParams(typeof location==='undefined'?'':location.search)
  private readonly film = this.query.has('debug') && this.query.has('film')
  private bodies?: Record<MetroCar['cab'], THREE.InstancedMesh>
  private doors?: THREE.InstancedMesh
  private wheels?: THREE.InstancedMesh
  private finish?: ReturnType<typeof metroFinish>
  private readonly matrix = new THREE.Matrix4()
  private readonly part = new THREE.Matrix4()
  private readonly carMatrix = new THREE.Matrix4()
  private readonly rotation = new THREE.Euler(0,0,0,'YXZ')
  private readonly head = new THREE.Vector3()
  private readonly aim = new THREE.Vector3()
  private eyeX=0
  private eyeZ=0
  readonly headlights: THREE.SpotLight[] = []

  constructor(private readonly region:string, private readonly left:boolean) { this.group.name = 'Metro trains' }

  add(id:string, x:number, z:number, lines:RailLine[], stations:MetroStation[]) {
    if (!lines.length && !stations.length) return
    this.chunks.set(id, {
      lines:lines.map(line=>{
        const points=line.points.slice()
        for(let i=0;i<points.length;i+=3) {points[i]+=x;points[i+2]+=z}
        return {...line,points}
      }),
      stations:stations.map(s=>({...s,x:s.x+x,z:s.z+z})),
    })
    this.dirty=true
  }
  remove(id:string) { if (this.chunks.delete(id)) this.dirty=true }
  prepare() {
    if(!this.dirty)return
    this.dirty=false
    const chunks=[...this.chunks.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,c])=>c)
    this.lines=chunks.flatMap(c=>c.lines)
    this.stations.splice(0,this.stations.length,...chunks.flatMap(c=>c.stations))
    this.paths=routes(this.lines,this.left,this.stations,this.film?undefined:this.paths)
  }
  near(x:number,z:number,radius:number) {
    this.prepare()
    return this.lines.filter(({points:p})=>{
      for(let i=0;i+5<p.length;i+=3)if(Math.min(p[i],p[i+3])<=x+radius && Math.max(p[i],p[i+3])>=x-radius &&
         Math.min(p[i+2],p[i+5])<=z+radius && Math.max(p[i+2],p[i+5])>=z-radius)return true
      return false
    })
  }
  track(x:number,z:number,tunnel=false,radius=200,eyeY?:number) { return nearestTrack(this.near(x,z,radius),x,z,tunnel,radius,eyeY) }
  /** A parallel track or platform does not create cover over the opposite side. */
  shelter(x:number,z:number,radius:number) {
    this.prepare()
    const sites=this.stations.filter(s=>s.y>=0 && Math.hypot(s.x-x,s.z-z)<radius+36).map(s=>({
      ...s, sn:Math.sin(s.heading),cs:Math.cos(s.heading), edge:s.half+1.58,
    }))
    if (!sites.length) return undefined
    return (px:number,py:number,pz:number) => sites.some(s=>{
      if (py>s.y+5.25 || py<s.y-.2) return false
      const dx=px-s.x,dz=pz-s.z
      const along=dx*s.sn-dz*s.cs, across=dx*s.cs+dz*s.sn
      const side=s.half ? Math.abs(across) : across
      return Math.abs(along)<30.95 && side>s.edge-1.04 && side<s.edge+3.69
    })
  }
  update(time:number,x:number,z:number,range:number) {
    this.prepare()
    this.eyeX=x; this.eyeZ=z
    this.cars.length=0
    if (!this.enabled || !Number.isFinite(time)) return
    const close: MetroCar[]=[]
    for (const route of this.paths)for (const car of departures(route,time,this.seed)) {
      if(Math.hypot(car.x-x,car.z-z)<range+22)close.push(car)
    }
    close.sort((a,b)=>(a.x-x)**2+(a.z-z)**2-(b.x-x)**2-(b.z-z)**2 || a.id.localeCompare(b.id))
    this.cars.push(...close.slice(0,MAX_CARS))
  }
  private batch(g:THREE.BufferGeometry, count:number, name:string) {
    g.setAttribute('railFinish',new THREE.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage))
    const mesh=new THREE.InstancedMesh(g,this.finish ??= metroFinish(),count)
    mesh.name=name;mesh.count=0;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false
    mesh.renderOrder=20
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.group.add(mesh)
    return mesh
  }
  draw(underground:boolean, wetness=0, precipitation=0, snow=0) {
    cityReflection.value=underground?0:Math.min(town.value,.58)
    // Keep the finish's outside moisture even when the camera is inside a bore.
    railWeather.uRailWetness.value=wetness
    railWeather.uRailRain.value=precipitation
    railWeather.uRailSnowCover.value=snow
    for (const light of this.headlights) light.visible=false
    if(!this.bodies) {
      if(!this.cars.length)return
      const colour=PALETTE[this.region]??0x385986
      this.bodies={front:this.batch(metroBody('front',colour),MAX_CARS,'Metro leading cab'),
        middle:this.batch(metroBody('middle',colour),MAX_CARS,'Metro passenger car'),
        rear:this.batch(metroBody('rear',colour),MAX_CARS,'Metro trailing cab')}
      this.doors=this.batch(metroDoor(colour),MAX_CARS*12,'Metro sliding doors')
      this.wheels=this.batch(metroAxle(),MAX_CARS*4,'Metro wheelsets')
      for (let i=0;i<2;i++) {
        const lamp=new THREE.SpotLight(0xffebd8,36,38,.44,1,1.5)
        lamp.name='Metro headlamp';lamp.visible=false;this.group.add(lamp,lamp.target)
        this.headlights.push(lamp)
      }
    }
    const doors=this.doors!, wheels=this.wheels!
    for(const k of kinds)this.bodies[k].count=0
    doors.count=wheels.count=0
    const covered=this.shelter(this.eyeX,this.eyeZ,150)
    let beams=0
    for(const c of this.cars) {
      if(!underground && c.y < -7.3) continue
      const back=c.cab==='rear'
      this.carMatrix.makeRotationFromEuler(this.rotation.set(c.pitch,-c.heading,0,'YXZ')).setPosition(c.x,c.y+.03,c.z)
      const mesh=this.bodies[c.cab]
      if(back)this.matrix.makeRotationY(Math.PI).premultiply(this.carMatrix)
      else this.matrix.copy(this.carMatrix)
      const {x,y,z}=c
      const sn=Math.sin(c.heading),cs=Math.cos(c.heading)
      const shelter=covered?.(x+cs*.95,y+3.45,z+sn*.95) || covered?.(x-cs*.95,y+3.45,z-sn*.95)
      const outside=THREE.MathUtils.smoothstep(y,RAIL_BORE,-.7)
      const rain=outside*(shelter?.45:1)
      const wet=.19+.81*outside
      const set=(part:THREE.InstancedMesh)=>{
        part.geometry.attributes.railFinish.setXYZ(part.count,wet,rain,0)
        part.setMatrixAt(part.count++,this.matrix)
      }
      set(mesh)
      if (c.cab==='front' && beams<1 && (underground || c.y>=-1.6)) {
        beams++
        for (const [i, lamp] of this.headlights.entries()) {
          this.head.set(i?1.04:-1.04,1.91,-8.83).applyMatrix4(this.carMatrix)
          this.aim.set(i?1.04:-1.04,.46,-30).applyMatrix4(this.carMatrix)
          lamp.position.copy(this.head);lamp.target.position.copy(this.aim)
          lamp.intensity=underground?12:13;lamp.visible=true
        }
      }
      for(const side of [-1,1])for(const door of METRO_DOORS)for(const leaf of [-1,1]) {
        const slide=side*c.doors>0?Math.abs(c.doors):0
        // The leaves retract behind the jambs, clearing about 1.36 m when open.
        this.part.makeRotationY(side===1?0:Math.PI).setPosition(side*(1.463-slide*.067),0,door+leaf*(.365+slide*.68))
        this.matrix.multiplyMatrices(this.carMatrix,this.part)
        set(doors)
      }
      const rotation=-(c.travel/.366)% (Math.PI*2)
      for(const z of [-6.41,-5.19,5.19,6.41]) {
        this.part.makeRotationX(rotation).setPosition(0,.362,z)
        this.matrix.multiplyMatrices(this.carMatrix,this.part)
        set(wheels)
      }
    }
    for(const mesh of [...kinds.map(k=>this.bodies![k]),doors,wheels]) {
      mesh.instanceMatrix.needsUpdate=true
      mesh.geometry.attributes.railFinish.needsUpdate=true
    }
  }
  dispose() {
    for(const o of this.group.children) if(o instanceof THREE.InstancedMesh) {o.geometry.dispose();o.dispose()}
    this.group.clear();this.group.removeFromParent()
    this.finish?.dispose()
  }
}
