import * as T from 'three'
import {makeGrip,gripSkin} from './grip'
import {makeRunoff,poseRig,type Conditions} from './runoff'
import {bodyImage,dermisImage} from './skin'
import {Stack} from '../textures/load'
import {merge} from './mesh'
import {renderCache} from '../render'
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),{sin,cos,PI}=Math
const surface=(color:number,roughness=.55,metalness=0,more:T.MeshStandardMaterialParameters={})=>new T.MeshStandardMaterial({color,roughness,metalness,...more})
const add=(parent:T.Group,g:T.BufferGeometry,m:T.Material)=>{const a=new T.Mesh(g,m);a.renderOrder=42;parent.add(a);return a}
export function canopy(i:number,r:number,u=0){
 const a=(i-.27)*PI/4,b=a+PI/4,t=sin(u*PI)
 return v(.699*r*((1-u)*sin(a)+u*sin(b)),.733-.263*r*r-.017*r+.015*r*t+.003*r*r*sin(5*u*PI)*t,-.699*r*((1-u)*cos(a)+u*cos(b)))
}
export async function makeUmbrella(camera:T.PerspectiveCamera,renderer:T.WebGLRenderer){
 const images=await Promise.all([bodyImage('skin'),bodyImage('hand-back'),bodyImage('hand-palm'),dermisImage(),bodyImage('lycra'),bodyImage('grip')])
 return renderCache(()=>{
  const skin=new Stack(1024,1,{bumps:true}),hands=new Stack(1254,3,{bumps:true,repeat:false})
  skin.fill(renderer,[{layer:0,img:images[0],bump:1.1}])
  hands.fill(renderer,images.slice(1,4).map((img,layer)=>({img,layer,bump:1.5})))
  const [cloth,rubber]=images.slice(4).map(img=>{
   const tex=new T.Texture(img);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.needsUpdate=true;return tex
  })
  const sweat={value:0},material=gripSkin({uSweat:sweat,uSkin:{value:skin.color.texture},uSkinN:{value:skin.bumps!.texture},uHand:{value:hands.color.texture},uHandN:{value:hands.bumps!.texture}})
  const rig=assemble(camera,cloth,rubber,material)
  return {
   update(t:number,state:Conditions,draw:boolean){sweat.value=.17*state.rain;rig.update(t,state,draw)},
   dispose(){rig.dispose();skin.dispose();hands.dispose()}
  }
 })
}

/** Geometry and simulation also run without an image decoder in tests. */
export function assemble(camera:T.PerspectiveCamera,cloth:T.Texture,handle:T.Texture,material:T.Material){
 const rig=new T.Group(),o=new T.Group();rig.add(o);o.rotation.set(.175,0,.235)
 // Batch the piping and spokes once. Individual segments would require hundreds of draws per pass.
 const bars=new Map<T.Material,T.BufferGeometry[]>()
 function rod(a:T.Vector3,b:T.Vector3,r:number,m:T.Material,end=r,sides=10){
  const d=b.clone().sub(a),bar=new T.CylinderGeometry(end,r,d.length(),sides),mid=a.clone().lerp(b,.5)
  bar.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,1,0),d.normalize())).translate(mid.x,mid.y,mid.z)
  if(!bars.has(m))bars.set(m,[])
  bars.get(m)!.push(bar)
 }
 const black=surface(0x151d22,.31,.55),silver=surface(0x89959a,.23,.7),rubber=surface(0x0f161c,.67),rim=surface(0x445861,.26),spoke=surface(0x3e474a,.29,.69)
 rod(v(0,.094,0),v(0,.738,0),.0078,black,.0066,32)
 for(const [h,r,w,m] of [[.078,.0194,.018,black],[.095,.0189,.003,silver],[.098,.0145,.008,black],[.285,.009,.006,spoke],[.291,.0084,.002,silver],[.497,.016,.047,rubber],[.522,.02,.012,black],[.537,.012,.008,silver]] as const)rod(v(0,h,0),v(0,h+w,0),r,m,r*.965,48)
 const fabric=cloth.clone();fabric.colorSpace=T.NoColorSpace;fabric.repeat.set(8,8)
 const colors=[0x21353f,0x263944,0x213440,0x20323f,0x25394a,0x243b4a,0x243849,0x253941]
 for(let i=0;i<8;i++){
  const geom=new T.BufferGeometry(),verts=[],uv=[],index=[],col=[]
  for(let j=0;j<=18;j++)for(let k=0;k<=24;k++){
   const r=j/18,u=k/24,p=canopy(i,r,u);verts.push(...p);uv.push(p.x,p.z)
   const shine=.73+.24*sin(PI*u)+.27*r-.19*Math.exp(-Math.min(u,1-u)*36)
   col.push(shine,shine,shine)
   if(j&&k){const a=j*25+k;index.push(a-26,a-1,a,a-26,a,a-25)}
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));geom.setAttribute('color',new T.Float32BufferAttribute(col,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(index);geom.computeVertexNormals()
  add(o,geom,surface(colors[i],.67,0,{bumpMap:fabric,bumpScale:.00012,vertexColors:true,side:T.DoubleSide,emissive:0x162831,emissiveIntensity:.31+.05*(i%3)}))
  for(let j=0;j<14;j++)rod(canopy(i,j/14).add(v(0,-.004,0)),canopy(i,(j+1)/14).add(v(0,-.004,0)),.0037,black)
  const joint=canopy(i,.57).add(v(0,-.011,0))
  rod(v(0,.53,0),joint,.003,spoke);rod(joint.clone().add(v(0,.001,0)),canopy(i,.57),.0053,silver)
  rod(canopy(i,.953),canopy(i,1.014),.0055,rubber)
  for(let j=0;j<24;j++)rod(canopy(i,1,j/24),canopy(i,1,(j+1)/24),.0032,rim,.0032,8)
 }
 for(const [material,parts] of bars){add(o,merge(parts),material);parts.forEach(p=>p.dispose())}
 bars.clear()
 camera.add(rig)
 const grip=makeGrip(camera,o,cloth,handle,material),flow=makeRunoff(camera,o,canopy)
 const near=camera.near,previous=v(),eye=v()
 camera.near=Math.min(.085,near);camera.updateProjectionMatrix()
 let phase=0,move=0,last=NaN
 function update(t:number,state:Conditions,draw:boolean){
  camera.getWorldPosition(eye)
  const dt=t-last,dist=Math.hypot(eye.x-previous.x,eye.z-previous.z)
  const reset=!(dt>0&&dt<=.55)||dist>Math.max(.7,8*dt)
  if(reset)phase=move=0
  else{
   move+=(Math.min(1,dist/dt/1.25)-move)*(1-Math.exp(-dt*9))
   phase+=Math.min(dist,2*dt)*PI/.73
  }
  previous.copy(eye);last=t
  const gust=state.wind*state.gusts*.35,pitch=T.MathUtils.clamp(camera.rotation.x,-.32,.22)
  poseRig(rig,t,phase,move,gust,pitch)
  if(draw)grip.update(t,phase,move,gust)
  flow.update(t,state,draw,reset)
 }
 function dispose(){
  rig.removeFromParent();flow.dispose();grip.hand.skeleton.dispose()
  const materials=new Set<T.Material>()
  rig.traverse(m=>{if(m instanceof T.Mesh){m.geometry.dispose();materials.add(m.material)}})
  materials.forEach(m=>m.dispose());cloth.dispose();fabric.dispose();handle.dispose()
  camera.near=near;camera.updateProjectionMatrix()
 }
 return {update,dispose,grip,water:flow.water,rig}
}
