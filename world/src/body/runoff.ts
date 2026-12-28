import * as T from 'three'
const {sin,cos,PI,sqrt,floor,min,max}=Math
const rnd=(x:number)=>{const s=sin(345.77*x+2.013)*45473.115;return s-floor(s)}
const sat=(x:number)=>min(1,max(0,x)), smooth=(x:number)=>sat(x)**2*(3-2*sat(x))
export interface Conditions {rain:number;wind:number;windDirection:number;gusts:number;seed:number}
export function poseRig(rig:T.Group,t:number,phase:number,move:number,gust:number,pitch:number){
 rig.position.set(.237+.008*sin(phase+.19)*move+.005*sin(t*.73),-.164+.007*sin(phase*2+.6)*move+.004*cos(t*1.6)+.08*(-.085-pitch),-.409+.007*sin(t*1.51))
 rig.rotation.set(.025*cos(.92*t)-pitch-.085,.022*sin(t*1.25),.018*cos(phase)*move+.03*sin(t*.98)+.022*gust,'YXZ')
}

/** Use the scene's lights, shadows and prefiltered sky. Keep the background
 * visible through each drop in one transparent draw, without rendering the
 * whole street again for a transmission texture. */
function runoffMaterial(){
 const mat=new T.MeshPhysicalMaterial({
  color:0x262626,ior:1.333,roughness:.19,transparent:true,premultipliedAlpha:true,
  side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
 })
 mat.customProgramCacheKey=()=> 'umbrella-runoff'
 mat.onBeforeCompile=shader=>{
  shader.vertexShader=`attribute vec3 water; varying vec3 vWater;\n`+shader.vertexShader
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    vWater = water;`)
  shader.fragmentShader=`varying vec3 vWater;\n`+shader.fragmentShader
   .replace('#include <normal_fragment_begin>', /* glsl */ `
    // Interpolate the two silhouette normals, then recover the facing
    // hemisphere. This works for the horizontal hem as well as falling beads.
    vec3 eye = normalize(vViewPosition);
    vec3 slope = vNormal - eye * dot(eye, vNormal);
    vec3 normal = normalize(slope + eye * sqrt(max(.001, 1. - dot(slope, slope))));
    vec3 nonPerturbedNormal = eye;
    float width = clamp(.56 * fwidth(vWater.x), .045, .65);
    diffuseColor.a *= vWater.y * (1. - smoothstep(1.-width, 1.+width, abs(vWater.x)));
    // Widen subpixel glints instead of letting single pixels flash on and off.
    roughnessFactor += .18 * (1. - vWater.z) + .32 * width;
   `)
   .replace('#include <lights_physical_pars_fragment>', /* glsl */ `
    #include <lights_physical_pars_fragment>
    vec3 waterRay;
    // A small forward lobe for backlit spray, using the same attenuated,
    // shadowed light as the surface reflection (including the lamp colour).
    void runoffLight(IncidentLight light, vec3 p, vec3 n, vec3 v, vec3 coat,
                     PhysicalMaterial m, inout ReflectedLight result) {
      RE_Direct_Physical(light, p, n, v, coat, m, result);
      float alignment = saturate(.5 + .5 * dot(light.direction, waterRay));
      // Short ripples along the wet edge and the breaking stream spread
      // grazing light across the otherwise very narrow specular footprint.
      float grazing = 1. - saturate(dot(n, v));
      float scatter = .036 * grazing * (.35 + .65 * abs(dot(n, light.direction)));
      result.directSpecular += light.color * (.19 * pow(alignment, 10.) + scatter);
    }
    #undef RE_Direct
    #define RE_Direct runoffLight
   `)
   .replace('#include <lights_fragment_begin>', /* glsl */ `
    // For a round drop the internal ray bisects the incoming and outgoing
    // directions. Sample the environment along the ray after both interfaces.
    vec3 insideRay = refract(-eye, normal, 1. / ior);
    waterRay = reflect(eye, insideRay);
    #include <lights_fragment_begin>
   `)
   .replace('#include <opaque_fragment>', /* glsl */ `
    // Two interfaces contribute at normal incidence. Repeated internal
    // reflections give a combined reflectance of 2F/(1+F).
    float surface = F_Schlick(material.specularColor, material.specularF90, saturate(dot(eye, normal))).r;
    float fresnel = 2. * surface / (1. + surface);
    outgoingLight += totalSpecular * (1. - fresnel);
    float bend = 0.;
    #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_PMREM)
      bend = (1. - fresnel) * saturate(.06 + .95 * (1. + dot(waterRay, eye)));
      vec3 ray = transformDirectionByInverseViewMatrix(waterRay, viewMatrix);
      outgoingLight += bend * envMapIntensity * textureLod(envMap, envMapRotation * ray, roughnessToMip(material.roughness)).rgb;
    #endif
    #include <opaque_fragment>
   `)
   .replace('#include <premultiplied_alpha_fragment>', /* glsl */ `
    #include <premultiplied_alpha_fragment>
    // Coverage softens the whole pixel. Only the reflected and redirected
    // fractions obscure the scene behind it; glints keep their full radiance.
    gl_FragColor.a *= fresnel + bend;
   `)
 }
 return mat
}

// Store world poses at simulation ticks, including skipped draws. Resample
// them in the current camera frame so a turn cannot drag falling water along.
const V=()=>new T.Vector3(), M=()=>new T.Matrix4(), FREQ=96
export function makeRunoff(camera:T.Camera,umbrella:T.Group,canopy:(i:number,r:number,u?:number)=>T.Vector3){
 const inverse=M(),track=Array.from({length:Math.ceil(.51*FREQ)+2},M)
 const history:{time:number;world:T.Matrix4}[]=[]
 let wet=0
 const delta=V(),tmp=V(),p=V(),v=V(),a=V(),b=V(),d=V(),right=V(),q=V(),w=V()
 function resample(t:number){
  inverse.copy(camera.matrixWorld).invert()
  let j=history.length-1
  for(let k=0;k<track.length;k++){
   const time=t-k/FREQ
   while(j>0&&history[j-1].time>=time)j--
   const current=history[j],prior=history[j-1],m=track[k].copy(current.world)
   if(prior){
    const f=(current.time-time)/(current.time-prior.time)
    for(let i=0;i<16;i++)m.elements[i]+=(prior.world.elements[i]-m.elements[i])*f
   }
   m.premultiply(inverse)
  }
 }
 const capacity=28000,g=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage)
 const normals=new T.BufferAttribute(new Int16Array(3*capacity),3,true).setUsage(T.DynamicDrawUsage)
 const params=new T.BufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage)
 const indices=new Uint16Array(capacity*3)
 g.setAttribute('position',xyz);g.setAttribute('normal',normals);g.setAttribute('water',params);g.setIndex(new T.BufferAttribute(indices,1).setUsage(T.DynamicDrawUsage))
 const mat=runoffMaterial(),water=new T.Mesh(g,mat)
 water.name='Hem, rivulets and spray';water.frustumCulled=false;water.renderOrder=49;water.receiveShadow=true;camera.add(water)
 const along=V(),across=V()
 let n=0,idx=0
 function pair(point:T.Vector3,side:T.Vector3,r:number,tilt:number,alpha:number,shine:number,connect:boolean){
  if(n+2>capacity)throw Error('Water buffer exceeded')
  // Both normals lie in the plane perpendicular to the viewing ray. Bend
  // them towards the ends of each bead or along the ripples of a stream.
  along.crossVectors(point,side).normalize()
  across.crossVectors(along,point).normalize().multiplyScalar(sqrt(1-tilt*tilt))
  along.multiplyScalar(tilt)
  for(const s of [-1,1]){
   xyz.setXYZ(n,point.x+s*r*side.x,point.y+s*r*side.y,point.z+s*r*side.z)
   normals.setXYZ(n,along.x+s*across.x,along.y+s*across.y,along.z+s*across.z)
   params.setXYZ(n++,s,alpha,shine)
  }
  if(connect){indices[idx++]=n-4;indices[idx++]=n-3;indices[idx++]=n-2;indices[idx++]=n-2;indices[idx++]=n-3;indices[idx++]=n-1}
 }
 function bead(x:T.Vector3,y:T.Vector3,r:number,alpha:number,shine:number){
  d.subVectors(y,x);right.crossVectors(d,x).normalize()
  for(let j=0;j<=6;j++){
   const u=j/6
   q.copy(x).addScaledVector(d,u)
   pair(q,right,r*sqrt(max(.001,4*u*(1-u)))*(.74+.42*u),2*u-1,alpha,shine*(.56+.44*sin(PI*u)),j>0)
  }
 }
 function flight(target:T.Vector3,pt:T.Vector3,age:number,radial:number,across:number,down:number){
  const h=age*FREQ,k=floor(h),f=h-k
  p.copy(pt).applyMatrix4(track[k]);tmp.copy(pt).applyMatrix4(track[k+1]);v.subVectors(p,tmp).multiplyScalar(FREQ)
  target.copy(p).lerp(tmp,f).addScaledVector(v,age*(1-.18*age))
  delta.set(radial*pt.x-across*pt.z,-down,radial*pt.z+across*pt.x).applyMatrix3(normal.setFromMatrix4(track[k]))
  return target.addScaledVector(delta,age).addScaledVector(w,age*age*.5)
 }
 const normal=new T.Matrix3(),gravity=new T.Matrix3()
 const drains:{pt:T.Vector3;i:number;seed:number;tip:boolean}[]=[]
 for(const i of [6,7,0,1,2]){
  const seed=i*7.23+.6
  drains.push({pt:canopy(i,1.014),i,seed,tip:true})
  for(let j=0;j<9;j++){
   const u=(j+.21+.58*rnd(i*79+j))/9
   drains.push({pt:canopy(i,1,u),i,seed:seed*104+j+.63,tip:false})
  }
 }
 water.visible=false
 const update=(t:number,state:Conditions,draw:boolean,reset:boolean)=>{
  const dt=t-(history.at(-1)?.time??NaN)
  if(reset||!(dt>0&&dt<=.55)) {history.length=0; wet=state.rain}
  else wet+=(state.rain-wet)*(1-Math.exp(-dt/(state.rain>wet?.16:.34)))
  umbrella.updateWorldMatrix(true,false)
  // Keep the sample just before the oldest drop, and reuse expired slots.
  let slot
  while(history.length>1&&history[1].time<t-.55)slot=history.shift()
  const frame=slot??{time:t,world:M()}
  frame.time=t;frame.world.copy(umbrella.matrixWorld);history.push(frame)
  if(!draw)return
  water.visible=wet>.004
  if(!water.visible){g.setDrawRange(0,0);water.userData.pairs=0;return}
  const {wind:gust}=state,wind=state.windDirection*PI/180
  n=idx=0
  resample(t)
  gravity.setFromMatrix4(inverse)
  w.set(sin(wind)*gust*1.04,-9.81,-cos(wind)*gust*1.04).applyMatrix3(gravity)
  for(const {pt,i,seed,tip} of drains){
   const s=seed+state.seed%8192
   a.copy(pt).applyMatrix4(track[0]);if(a.z>-.22||Math.abs(a.x)>-1.7*a.z)continue
   const load=wet*sat(.81-.87*(a.y-.25)),pulse=(x:number)=>.51+.27*sin(x*5.4+s)+.16*cos(x*11.1+s*4)+.09*sin(22*x+s*1.9)
   if(tip){
    // Thin wet piping and moving bulges along the downhill edge of each gore.
    const downhill=canopy(i,1,1).applyMatrix4(track[0]).y<a.y?1:-1
    for(let j=0;j<=56;j++){
     const f=j/56,clock=f*5.6-downhill*(t*2.9+.08*sin(t*3))+s
     const wet=.56+.2*cos(clock*6.28)+.24*sin(9*clock+.31)
     b.copy(canopy(i,1,f)).applyMatrix4(track[0]);b.y-=.003
     right.set(0,1,0);pair(b,right,.0016+.0017*wet,.13*sin(clock*6.28),(.36+.17*wet)*sqrt(load),.54+.38*wet,j>0)
    }
    // Emission history gives each stream a changing width. Pull it apart
    // into ligaments and pearls after its first few centimetres of travel.
    const outward=.23+.08*sin(s),side=.05*cos(s)
    for(let k=0;k<=24;k++){
     const age=k/120,src=t-age
     flight(a,pt,age,outward,side,.37)
     const mass=smooth((pulse(src)-.08)/.54)*load
     const split=smooth((age-.05)/.13),pearl=.5+.5*sin(src*133+s+sin(36*src))
     const span=.0058*sqrt(mass+.09)/sqrt(1+age*16)*(.95+.22*sin(src*66+s))
     const alpha=(.15*load+.77*mass)*(1-split)*(1-.9*split*(1-pearl))
     right.set(1,.17*sin(15*src+s),0).normalize()
     pair(a,right,span*(1+split*(pearl-.6)),.54*cos(66*src+s),alpha,.51+.42*cos(68*src+s),k>0)
    }
   }
   const rate=tip?23+4*rnd(s):1.65+3.1*rnd(s),offset=rnd(s+2),cycle=floor(t*rate+offset)
   // Before detaching, water thickens at the seam and the neck stretches.
   const f=t*rate+offset-cycle
   a.copy(pt).applyMatrix4(track[0]);a.y-=.0015
   b.copy(a);b.y-=tip?.012:.002+.0105*f*f
   bead(a,b,(tip?.0058:.0016+.0025*sqrt(f))*load,.64,.92)
   for(let j=cycle;j>=cycle-Math.ceil(rate*.51);j--){
    const id=s*127.3+j*5.9,release=(j-offset)/rate,age=t-release
    if(age<0||age>.51)continue
    const strength=tip?smooth((pulse(release)-.1)/.54):.36+.64*rnd(id*3)
    if(strength<.02)continue
    const radial=tip?.23+.08*sin(s)+.12*(rnd(id)-.5):.075+.25*rnd(id)
    const sway=tip?.05*cos(s)+.125*(rnd(id+1)-.5):.24*(rnd(id+1)-.5)
    const down=tip?.32+.12*rnd(id+3):.18+.13*rnd(id+3)
    flight(b,pt,age,radial,sway,down);b.y-=.007
    if(b.y<.85*b.z||b.z>-.11)continue
    const shutter=.009+.006*rnd(id+4)
    flight(a,pt,max(0,age-shutter),radial,sway,down);a.y-=.001
    const fade=(1-smooth((age-.25)/.25))*(tip?smooth((age-.035)/.085):1)
    const size=(tip?.0031:.0017)+.00162*rnd(id+7)
    bead(a,b,size*(1-.25*age),(.52+.3*rnd(id+5))*fade*strength*load/(1+4*age),.56+.4*rnd(id+8))
   }
  }
  g.setDrawRange(0,idx);water.userData.pairs=n/2
  for(const attr of [xyz,normals,params,g.index!]){
   attr.clearUpdateRanges();attr.addUpdateRange(0,attr===g.index?idx:3*n);attr.needsUpdate=true
  }
 }
 return {update,water,dispose(){water.removeFromParent();g.dispose();mat.dispose();history.length=0}}
}
