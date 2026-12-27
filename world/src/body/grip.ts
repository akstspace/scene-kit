import * as T from 'three'
import {handGeometry,pose,HAND_BONES,FORE,HAND,WRIST,type HandPose} from './hand'
import {matrices,rigged} from './mesh'
import {skinMaterial} from './skin'
import {solve} from './parts'
import {FORE_SKIN,loft} from './limbs'
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),mat=(color:number,roughness:number,props:T.MeshStandardMaterialParameters={})=>new T.MeshStandardMaterial({color,roughness,...props})
const add=(parent:T.Object3D,g:T.BufferGeometry,m:T.Material)=>{const a=new T.Mesh(g,m);a.renderOrder=42;parent.add(a);return a}
const {sin,cos,PI}=Math
// Grip-specific normals, wetness and contact shadows must never affect the cast.
export function gripSkin(uniforms: Record<string,T.IUniform>){
 const material=skinMaterial.clone()
 material.onBeforeCompile=(s,r)=>{
  skinMaterial.onBeforeCompile(s,r)
  Object.assign(s.uniforms,uniforms)
  // The coordinate after skinning is local to the grip. Allow pad compression
  // without driving the fingers through the rubber. Keep all original UVs.
  s.vertexShader=s.vertexShader.replace('vBn = normal;', 'vBn = flatN;').replace('#include <common>','#include <common>\nattribute vec3 flatN; varying vec3 localGrip;').replace('#include <skinning_vertex>',`#include <skinning_vertex>
   float radius=max(length(transformed.xz),.00001);
   float surface=.0186;
   transformed.xz*=max(1.,surface/radius);localGrip=transformed;`)
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 localGrip;').replace('side *= smoothstep(.75, 1., mix(back.a, inner.a, palmar));',`side *= smoothstep(.75,1.,mix(back.a,inner.a,palmar));
   float mound=smoothstep(.002,.035,-vB.x)*(1.-smoothstep(.043,.081,-vB.z));
   side *= 1.-.42*mound;`).replace('#include <opaque_fragment>',`
   float gripShadow=smoothstep(.0185,.031,length(localGrip.xz));
   float cuffShadow=1.-.41*smoothstep(-.013,.009,vB.z);
   outgoingLight*=mix(vec3(.46,.36,.33),vec3(1.),gripShadow)*cuffShadow;
   #include <opaque_fragment>`)
 }
 material.customProgramCacheKey=()=> 'umbrella-grip'
 return material
}
function cuff(root:T.Group,map:T.Texture){
 const textile=mat(0x405b6b,.52,{map,bumpMap:map,bumpScale:.00011,side:T.DoubleSide}),edging=mat(0x2a3944,.63,{map,side:T.DoubleSide}),thread=mat(0x607786,.69)
 const part=(from:number,to:number,extra:number,m:T.Material,fold=1)=>{
  const g=loft(FORE_SKIN,{from,to,rings:Math.ceil((to-from)*.84)+4,around:100,weigh:()=>new Map([[0,1]]),grow:(a,t)=>{
   const w=Math.min(1,Math.max(0,(230-t)/14))
   return extra+fold*(1.1*sin(11*a+.09*t)+.38*cos(23*a-.11*t)+w*(2.15*sin(.27*t+1.93*sin(a*3))+1.1*cos(a*8-t*.14)))
  },extra:{uv:(a,t)=>[a/PI*3,t/31]}})
  g.translate(0,0,.255);add(root,g,m)
 }
 part(43,230,12,textile);part(226,250,8.5,edging,.44);part(227,232,11.3,textile,.7);part(247,251,9.1,edging,.4);part(244.2,244.55,9.05,thread,.41);part(229,229.6,12.05,thread,.69)
}
// Spread wrist flexion and the thumb root over neighbouring skin. The
// underlying palm and nail UVs remain in the unposed model's coordinates.
function soften(g:T.BufferGeometry){
 const {position:p,skinIndex:index,skinWeight:weight}=g.attributes,links=Array.from({length:p.count},()=>new Set<number>()),tris=g.index!.array
 for(let i=0;i<tris.length;i+=3)for(let k=0;k<3;k++){
  const a=tris[i+k],b=tris[i+(k+1)%3];links[a].add(b);links[b].add(a)
 }
 interface Row {i:number;row:Float32Array;write:Float32Array;neighbours:Row[]}
 const rows: Row[]=[]
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i)
  if(z>.036||z<-.062||z<-.032&&x>-.01)continue
  const row=new Float32Array(HAND_BONES)
  for(let k=0;k<4;k++)row[index.getComponent(i,k)]+=weight.getComponent(i,k)
  rows.push({i,row,write:new Float32Array(HAND_BONES),neighbours:[]})
 }
 const graph=new Map(rows.map(q=>[q.i,q]));for(const q of rows)q.neighbours=[...links[q.i]].map(j=>graph.get(j)).filter(r=>r!==undefined)
 for(let step=0;step<18;step++){
  for(const {row,write,neighbours} of rows){
   for(let j=0;j<HAND_BONES;j++){
    let b=0;for(const adj of neighbours)b+=adj.row[j]
    write[j]=neighbours.length?.27*row[j]+.73*b/neighbours.length:row[j]
   }
  }
  for(const q of rows)q.row.set(q.write)
 }
 for(const {i,row} of rows){
  const ids=Array.from(row.keys()).sort((a,b)=>row[b]-row[a]).slice(0,4),total=ids.reduce((s,j)=>s+row[j],0)
  ids.forEach((j,k)=>{index.setComponent(i,k,j);weight.setComponent(i,k,row[j]/total)})
 }
}
// Sculpt the opposed thumb in the posed frame. Averaging the bone normals
// alone preserves the creases and valleys of the open palm between joints.
function fitGrip(geom:T.BufferGeometry,bones:T.Matrix4[]){
 const {position:p,normal:n,look,skinIndex:index,skinWeight:weight}=geom.attributes as Record<string,T.BufferAttribute>
 geom.setAttribute('flatN',n.clone())
 const posed=p.clone(),transform=new T.Matrix4(),point=v(),base=geom.index!.array,adj=Array.from({length:p.count},():number[]=>[])
 const matrix=(i:number)=>{
  const arr=transform.elements;arr.fill(0)
  for(let k=0;k<4;k++){
   const w=weight.getComponent(i,k),m=bones[index.getComponent(i,k)].elements
   for(let j=0;j<16;j++)arr[j]+=m[j]*w
  }
  return transform
 }
 for(let i=0;i<base.length;i+=3)for(let k=0;k<3;k++)adj[base[i+k]].push(base[i+(k+1)%3])
 const blend=new Float32Array(p.count),s=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i)
  point.fromBufferAttribute(p,i).applyMatrix4(matrix(i))
  blend[i]=(1-s(.006,.034,z))*s(-.091,-.05,z)*(1-s(-.009,.025,x))*(1-look.getY(i))
  const pad=Math.exp(-(((z+.033)/.03)**2+((x+.014)/.026)**2))*s(.002,.021,-p.getY(i))
  point.x-=.012*pad;point.z+=.009*pad
  const padSide=s(.018,.044,-x)*s(.018,.048,-z)*(1-s(.076,.097,-z)*s(-.054,-.038,x))
  const tip=padSide*s(.039,.099,-z)
  point.x+=.012*tip;point.z+=.004*tip
  point.y-=.0058*padSide
  const mound=Math.exp(-(((z+.036)/.029)**2+((x+.036)/.029)**2))
  point.z+=.011*mound*s(-.003,.018,-p.getY(i))
  point.y-=.006*mound
  // The thumb curls across the grip, pushing the pad at its base toward
  // the wrist. Round the exposed surface into the palm at that contact.
  const radius=Math.hypot((point.x-.013)/.03,(point.y-.026)/.036)
  point.z+=.006*(1-s(.04,.087,-z))*s(.013,.036,point.z)*Math.exp(-radius*radius)
  posed.setXYZ(i,point.x,point.y,point.z)
 }
 const copy=posed.array.slice()
 for(let pass=0;pass<56;pass++){
  copy.set(posed.array)
  for(let i=0;i<p.count;i++)if(blend[i]&&adj[i].length){
   let x=0,y=0,z=0
   for(const j of adj[i]){x+=copy[3*j];y+=copy[3*j+1];z+=copy[3*j+2]}
   const t=blend[i]*.69,b=t/adj[i].length,a=1-t
   posed.setXYZ(i,copy[3*i]*a+b*x,copy[3*i+1]*a+b*y,copy[3*i+2]*a+b*z)
  }
 }
 const surface=new T.BufferGeometry();surface.setAttribute('position',posed);surface.setIndex(geom.index);surface.computeVertexNormals()
 const result=surface.attributes.normal,delta=v(),flat=v()
 for(let pass=0;pass<21;pass++){
  copy.set(result.array)
  for(let i=0;i<p.count;i++)if(blend[i]&&adj[i].length){
   point.set(0,0,0);for(const j of adj[i])point.add(delta.fromArray(copy,j*3))
   point.multiplyScalar(.72/adj[i].length).addScaledVector(flat.fromArray(copy,i*3),.28).normalize();result.setXYZ(i,point.x,point.y,point.z)
  }
 }
 for(let i=0;i<p.count;i++){
  const m=matrix(i).invert();point.fromBufferAttribute(posed,i)
  const muscle=blend[i]*s(.025,.051,point.z)*(1-s(.075,.101,point.z))
  delta.set((point.x-.029)/.029,(point.y-.009)/.039,(point.z-.046)/.026).normalize()
  point.applyMatrix4(m);p.setXYZ(i,point.x,point.y,point.z)
  point.fromBufferAttribute(result,i).lerp(delta,muscle*.57).transformDirection(m);flat.fromBufferAttribute(n,i).lerp(point,.94*blend[i]).normalize();n.setXYZ(i,flat.x,flat.y,flat.z)
 }
 surface.dispose()
}
const curls=[[.952,1.355,1.073,.102],[1.032,1.505,1.116,.046],[.957,1.381,1.065,-.017],[.719,1.304,1.007,-.072]]
export function makeGrip(camera:T.Camera,umbrella:T.Group,cloth:T.Texture,rubber:T.Texture,skin:T.Material){
 rubber.repeat.set(2,5)
 const sleeve=new T.Group(),arm=new T.Group();umbrella.add(arm);arm.add(sleeve);cuff(sleeve,cloth)
 const bones=matrices(HAND_BONES),geom=handGeometry(1).clone();soften(geom)
 const hand=rigged(geom,skin,bones)
 hand.castShadow=false
 hand.renderOrder=43;arm.add(hand)
  const grip=add(umbrella,new T.CylinderGeometry(.0189,.0186,.183,64),mat(0xd2d4d7,.49,{map:rubber,bumpMap:rubber,bumpScale:.00015}));grip.position.y=-.009
 for(let i=0;i<5;i++){
   const ridge=add(umbrella,new T.TorusGeometry(.01894,.00037,8,64),mat(0x23252a,.54));ridge.rotation.x=PI/2;ridge.position.y=.065+i*.0022
 }
  const wrist=v(.034,0,.076),fore=v(),elbow=v(),shoulder=v(),pole=v(),full=new T.Quaternion(),half=new T.Quaternion(),axis=v(0,0,1),base=new T.Quaternion().setFromEuler(new T.Euler(.127,0,-PI/2,'XYZ')),ones=v(1,1,1)
 const align=new T.Quaternion().setFromAxisAngle(axis,-PI/2)
 function update(t:number,phase:number,move:number,gust:number,yaw=.12){
  const weight=.52+.28*sin(.89*t)+.12*move*cos(phase-.61)+.08*sin(.45*t+2),lift=Math.pow(.5+.5*cos(t*.81-.09),10)
  arm.rotation.y=yaw+.03*sin(t*.71)+.011*move*sin(phase)+.013*gust
  arm.position.y=-.008+.0013*lift
  arm.updateWorldMatrix(true,false)
  const rel=arm.matrixWorld.clone().invert().multiply(camera.matrixWorld)
  shoulder.set(.184+.014*sin(phase)*move,-.258+.006*cos(phase*2)*move,.046).applyMatrix4(rel)
   pole.set(.47,-.82,.38).transformDirection(rel)
  solve(shoulder,wrist.clone(),.29,.255,pole,elbow)
  fore.subVectors(elbow,wrist).normalize();full.setFromUnitVectors(axis,fore)
  sleeve.position.copy(wrist);sleeve.quaternion.copy(full)
  full.multiply(align);half.copy(full).slerp(base,.72)
  const pivot=wrist.clone().add(v(0,0,.012).applyQuaternion(base)).sub(v(0,0,.012).applyQuaternion(full))
  sleeve.position.copy(pivot)
  for(let i=FORE;i<FORE+3;i++)bones[i].compose(pivot,full,ones)
  bones[WRIST].compose(wrist,half,ones);bones[HAND].compose(wrist,base,ones)
   const [over,down,roll,mcp,ip]=[-.10,.357,.843,.819,.137]
   // Let the thumb settle later than the index when the grip readjusts.
   const settle=Math.pow(.5+.5*cos(t*.81-.26),10), pressure=weight-.5
   pose(bones,{thumb:{over:over+.035*pressure-.018*lift,down:down-.024*lift,roll:roll+.033*pressure+.017*settle,bend:[mcp+.046*pressure-.042*lift,ip+.065*pressure+.083*settle-.05*lift]},fingers:curls.map(([a,b,c,spread],j)=>{
   const bend=(weight-.48)*.026+.004*sin(t*(1.17+j*.12)+j)+.008*gust-(j===0?.049:j===3?.023:.007)*lift
   return {bend:[a+bend,b+bend,c+1.4*bend],spread}
  }) as HandPose['fingers']})
 }
  update(2,0,0,0,.08);fitGrip(geom,bones)
  return {update,hand,grip,arm}
}
