import { surfaceOf } from './surface.mjs'
import { breeds } from './pelage/index.mjs'
import { detailSkin, shapePads } from './pelage/features.mjs'

// Refine the library's skinned, triangulated coats in their bind pose. Sharing
// one midpoint per indexed edge and using welded endpoint normals also keeps
// colour boundaries closed where the exporter split a primitive in two.
export function refineSkin(T, g, paws = false) {
  const { position, normal, skinIndex, skinWeight, color } = g.attributes
  if (!g.index || !skinIndex || !skinWeight || !normal || g.groups.length || Object.keys(g.morphAttributes).length) return
  if (Object.keys(g.attributes).some(k => !['position','normal','skinIndex','skinWeight','color'].includes(k))) return
  const count = position.count, attrs = {}, edges = new Map(), index = []
  for (const [name,attr] of Object.entries(g.attributes)) {
    const data = attrs[name] = []
    for (let i=0; i<count; i++) for (let j=0; j<attr.itemSize; j++) data.push(attr.getComponent(i,j))
  }
  const a = new T.Vector3(), b = a.clone(), na = a.clone(), nb = a.clone(), push = a.clone()
  function midpoint(i,j) {
    if (i > j) [i,j] = [j,i]
    const key = i * count + j
    if (edges.has(key)) return edges.get(key)
    const at = attrs.position.length / 3
    edges.set(key,at)
    a.fromBufferAttribute(position,i); b.fromBufferAttribute(position,j).sub(a)
    na.fromBufferAttribute(normal,i); nb.fromBufferAttribute(normal,j)
    a.addScaledVector(b,.5)
    // Keep soles flat and avoid rounding across thin ear margins. All twelve
    // animated quadrupeds use Y for height and have soles close to zero.
    // On canines allow a small curve on the upper part of the digits.
    // Both endpoints must clear the sole; never bulge a contact edge.
    const pad = paws && a.y <= .18 && Math.min(position.getY(i),position.getY(j)) > .018
    if ((a.y > .18 || pad) && na.dot(nb) > -.2) {
      push.copy(nb).multiplyScalar(nb.dot(b)).addScaledVector(na,-na.dot(b))
      a.add(push.multiplyScalar(.097).clampLength(0, Math.min(pad ? .012 : .055,.085*b.length())))
    }
    attrs.position.push(a.x,a.y,a.z)
    na.add(nb)
    if (na.lengthSq() < 1e-10) na.copy(nb)
    na.normalize(); attrs.normal.push(na.x,na.y,na.z)
    if (color) for (let k=0; k<color.itemSize; k++) attrs.color.push((color.getComponent(i,k) + color.getComponent(j,k)) * .5)
    // Blending joint *numbers* folds the skin towards unrelated bones. Merge
    // the two palettes, retaining the four largest influences in stable order.
    const joints = new Map()
    for (const v of [i,j]) for (let k=0; k<4; k++) {
      const joint = skinIndex.getComponent(v,k), weight = skinWeight.getComponent(v,k)
      if (weight > 0) joints.set(joint,(joints.get(joint) ?? 0) + weight)
    }
    const top = [...joints].sort(([ia,wa],[ib,wb]) => wb-wa || ia-ib).slice(0,4)
    const sum = top.reduce((total,[,w])=>total+w,0)
    for (let k=0; k<4; k++) {
      attrs.skinIndex.push(top[k]?.[0] ?? 0)
      attrs.skinWeight.push(sum ? (top[k]?.[1] ?? 0) / sum : Number(k === 0))
    }
    return at
  }
  for (let i=0; i<g.index.count; i+=3) {
    const x = g.index.getX(i), y = g.index.getX(i+1), z = g.index.getX(i+2)
    const xy = midpoint(x,y), yz = midpoint(y,z), zx = midpoint(z,x)
    index.push(x,xy,zx, y,yz,xy, z,zx,yz, xy,yz,zx)
  }
  for (const [name,data] of Object.entries(attrs)) {
    const Attribute = name === 'skinIndex' ? T.Uint16BufferAttribute : T.Float32BufferAttribute
    g.setAttribute(name,new Attribute(data,g.attributes[name].itemSize))
  }
  g.setIndex(index)
  g.computeBoundingSphere(); g.computeBoundingBox()
  return true
}

/** After rounding the normals, before applying the grain of the coat. */
export function refineHerd(T, scene, asset) {
  const coats = new Map(), bounds = new T.Box3(), eyes = [], rims = [], fit = pelage[asset.id]
  const paws = ['dog','dog-husky','wolf','fox'].includes(asset.id)
  scene.traverse(mesh => {
    if (!mesh.isSkinnedMesh || !refineSkin(T,mesh.geometry,paws)) return
    bounds.union(mesh.geometry.boundingBox)
    const mat = mesh.material
    if (!mat.isMeshStandardMaterial || mat.map) return
    const family = surfaceOf(asset,mat.name,mesh.name)
    if (family === 'nose' || family === 'hair' || family === 'fleece' || (asset.id === 'deer' && family === 'horn')) detailSkin(T,mat,asset.id)
    if ((family === 'nose' || family === 'hair') && (asset.id === 'cow' || asset.id === 'bull')) bovineMuzzle(T,mat,asset.id)
    // Both cervids use the same material for the hooves and the nose.
    if (family === 'nose' || (asset.id === 'deer' && mat.name === 'Hooves') || (asset.id === 'stag' && mat.name === 'Material.001')) {
      if (muzzles[asset.id]) noseLeather(T,mat,muzzles[asset.id])
    }
    if (family === 'eye') eyes.push(mesh)
    // The two dogs share a single black material between their nose and
    // the ring separating the central iris from both scleral corners.
    if (family==='nose' && ['dog','dog-husky'].includes(asset.id)) rims.push(mesh)
    if (family !== 'hair' && family !== 'fleece') return
    // Split primitives share bones, even when each has a cloned Skeleton.
    const key = [family,mesh.skeleton?.bones[0]?.uuid,...mesh.matrixWorld.elements].join(':')
    if (!coats.has(key)) coats.set(key,[])
    coats.get(key).push(mesh)
  })
  shapePads(T,scene,asset.id,muzzles[asset.id])
  for (const meshes of coats.values()) {
    if (meshes.length > 1) blendCoat(T,meshes,bounds,asset.id)
    if (fit && meshes[0].skeleton) mantle(T,meshes,bounds,fit[3],breeds[asset.id].default)
  }
  if (fit && eyes.length) return finishEyes(T,eyes,fit,asset.id,rims)
}

// Weld only the colour samples. A primitive can have several indices for
// every corner, and another primitive can touch it at just one point.
function coatGraph(T, meshes) {
  const sites = new Map(), parts = new Map()
  for (const mesh of meshes) {
    const { index, attributes:{ position } } = mesh.geometry
    const tint = mesh.material.color.clone().convertLinearToSRGB()
    const vertices = []
    parts.set(mesh,vertices)
    for (let i=0; i<position.count; i++) {
      const key = `${position.getX(i)},${position.getY(i)},${position.getZ(i)}`
      if (!sites.has(key)) sites.set(key,new Map())
      const site = sites.get(key)
      if (!site.has(mesh)) site.set(mesh,{site, tint, p:new T.Vector3().fromBufferAttribute(position,i), ring:new Map()})
      vertices.push(site.get(mesh))
    }
    for (let i=0; i<index.count; i+=3) {
      const a = vertices[index.getX(i)], b = vertices[index.getX(i+1)], c = vertices[index.getX(i+2)]
      a.ring.set(b.site,b).set(c.site,c)
      b.ring.set(c.site,c).set(a.site,a)
      c.ring.set(a.site,a).set(b.site,b)
    }
  }

  return {sites,parts}
}

function blendCoat(T, meshes, bounds, id) {
  const {sites,parts} = coatGraph(T,meshes)
  // Two copies must also share a neighbour: only a complete common edge
  // joins their fans. Give a three-colour junction one common sample too.
  const band = new Set()
  for (const site of sites.values()) {
    if (site.size < 2) continue
    const ends = new Map(), seam = new Set()
    for (const v of site.values()) for (const end of v.ring.keys()) {
      if (ends.has(end)) seam.add(ends.get(end)).add(v)
      else ends.set(end,v)
    }
    if (!seam.size) continue
    const [hub] = seam, mean = new T.Color(0)
    for (const v of seam) {
      mean.add(v.tint)
      v.hub = hub
      if (v !== hub) for (const [end,n] of v.ring) hub.ring.set(end,n)
    }
    hub.tint = mean.multiplyScalar(1/seam.size)
    band.add(hub)
  }

  // Two simultaneous passes round the sawteeth of the outline. Limit the
  // reach on long flank triangles; small markings get a finer feather.
  // Work in perceptual colour so cream doesn't swamp a dark neighbour.
  const height = bounds.max.y - bounds.min.y, sample = new T.Color()
  if (!band.size || height <= 0) return
  for (let pass=0; pass<2; pass++) {
    for (const v of [...band]) for (const n of v.ring.values()) band.add(n.hub ?? n)
    for (const v of band) {
      const mean = new T.Color(0)
      for (const n of v.ring.values()) {
        const weight = Math.min(1,.032*height/v.p.distanceTo(n.p))
        mean.add(sample.lerpColors(v.tint,(n.hub ?? n).tint,weight))
      }
      v.next = v.tint.clone().lerp(mean.multiplyScalar(1/v.ring.size),.68)
    }
    for (const v of band) v.tint = v.next
  }

  // Keep the original sole colour, even when it shares a coat material.
  const base = new T.Color()
  for (const [mesh,vertices] of parts) {
    if (!vertices.some(v => v.hub)) continue
    const old = mesh.material, g = mesh.geometry, source = old.vertexColors && g.attributes.color
    const color = source || new T.Float32BufferAttribute(vertices.length*3,3)
    for (let i=0; i<vertices.length; i++) {
      const v = vertices[i].hub ?? vertices[i]
      // The stag's antlers raise the bounding box far above its shoulders.
      // Use the fetlock in bind units to feather the upper sock seam while
      // retaining the separate dark hoof and dewclaws below it.
      const amount = id==='stag' ? T.MathUtils.smoothstep(v.p.y,.275,.355)
        : T.MathUtils.smoothstep((v.p.y-bounds.min.y)/height,.085,.14)
      if (band.has(v) && amount) sample.copy(v.tint).convertSRGBToLinear().lerp(old.color,1-amount)
      else sample.copy(old.color)
      if (source) sample.multiply(base.fromBufferAttribute(source,i))
      color.setXYZ(i,sample.r,sample.g,sample.b) // Preserve any authored alpha.
    }
    g.setAttribute('color',color)
    // Three multiplies vertex colour by the base before cover() and the
    // wet finish. Clone locally, retaining the hooks Material.copy omits.
    const mat = mesh.material = old.clone()
    mat.onBeforeCompile = old.onBeforeCompile
    mat.customProgramCacheKey = old.customProgramCacheKey
    mat.color.set(0xffffff)
    mat.vertexColors = true
  }
}

// Iris pigment, horizontal and vertical pupil radii, and the strength of
// countershading. Both eye halves share a chart reflected about the skull.
const pelage = {
  dog: [0x603e24,.49,.56,.13], 'dog-husky': [0x709299,.53,.61,.18],
  wolf: [0x926734,.5,.59,.19], fox: [0x8e5525,.31,.66,.21],
  cow: [0x623a21,.67,.29,.12], bull: [0x543421,.68,.31,.10],
  horse: [0x432818,.67,.36,.13], 'horse-white': [0x4c301e,.67,.36,.085],
  donkey: [0x77522c,.66,.31,.17], deer: [0x5c361e,.65,.36,.2],
  stag: [0x68401f,.66,.34,.16], alpaca: [0x543728,.59,.4,.14]
}

// Reduce broad reflections from the studio lights without dulling the
// pinpoint catchlights. Compress the specular lobe before tone mapping.
export const cornea = `
  #include <aomap_fragment>
  vec3 gleam = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
  float peak = max(gleam.r,max(gleam.g,gleam.b));
  float response = .52 / (1. + 8.5 * peak);
  reflectedLight.directSpecular *= response;
  reflectedLight.indirectSpecular *= response;`

// Paired nostrils: centre X/Y, foremost point and half width in bind units.
const muzzles = {
  dog:[.055,2.566,2.494,.027], 'dog-husky':[.052,2.553,2.415,.026], fox:[.034,1.952,2.703,.019], wolf:[.05,2.075,2.561,.028],
  horse:[.119,3.61,3.45,.047], 'horse-white':[.119,3.61,3.45,.047], donkey:[.108,2.665,2.999,.04],
  alpaca:[.068,4.542,2.568,.028],
  deer:[.064,3.664,2.755,.032], stag:[.082,3.493,3.036,.039],
}
function noseLeather(T,mat,fit) {
  const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => key+'|nose-leather'
  mat.onBeforeCompile = function(shader,renderer) {
    compile.call(this,shader,renderer)
    shader.uniforms.nares = {value:new T.Vector4(...fit)}
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnout;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnout = position;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnout; uniform vec4 nares;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 muzzle = vec3(abs(vSnout.x),vSnout.yz)-nares.xyz;
        vec2 nostril = (muzzle.xy - vec2(.32*muzzle.z,0.))/nares.w;
        float side = smoothstep(.08,.11,nares.x);
        float dog = 1.-smoothstep(.028,.032,nares.w);
        float dNose = length(vec2(nostril.x+.45*nostril.y,nostril.y*mix(1.27,.77,side)));
        float flare = length(vec2(nostril.x-.78,(nostril.y+.42-.27*nostril.x)*3.2));
        float depth = smoothstep(-3.,-1.,muzzle.z/nares.w);
        float hole = (1.-smoothstep(.46,1.09,min(dNose,flare+.22)))*depth;
        float ridge = depth*exp(-12.*pow(abs(dNose-1.18),2.));
        float cleft = depth*(1.-side)*(1.-smoothstep(-.8,.18,nostril.y))*(1.-smoothstep(.0,.009,abs(vSnout.x)));
        float grain = sin(57.*nostril.x+sin(25.*nostril.y))*sin(43.*nostril.y-4.*nostril.x);
        float pebble = grain*(1.-smoothstep(.015,.074,length(fwidth(nostril))));
        diffuseColor.rgb *= (1.+(.38+.14*dog)*ridge-(.98-.07*dog)*hole)*(1.-.78*cleft)*(1.+.19*pebble*depth*dog);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.directSpecular *= 1.-hole;
        reflectedLight.indirectSpecular *= 1.-hole;`)
  }
}

function bovineMuzzle(T,mat,id) {
  // This material also covers the cow's udder. Restrict the nose leather
  // and paired slanted nostrils to the forward end in bind space.
  const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => key + '|bovine-muzzle'
  mat.onBeforeCompile = function(shader,renderer) {
    compile.call(this,shader,renderer)
    shader.uniforms.uLeather = {value:new T.Color(id === 'bull' ? 0x403127 : 0x985e50)}
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMuzzle;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMuzzle = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMuzzle; uniform vec3 uLeather;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float nostrilShade = 0.;
      if (vMuzzle.z > 4.7) {
        vec2 q = vec2(abs(vMuzzle.x)-.143,vMuzzle.y-3.119);
        float r = length(vec2(q.x-.48*q.y,q.y+.48*q.x)/vec2(.056,.085));
        float rim = exp(-10.*(r-1.23)*(r-1.23));
        float lip = smoothstep(2.84,3.04,vMuzzle.y);
        float leather = smoothstep(4.738,4.886,vMuzzle.z-.68*max(0.,vMuzzle.y-3.18));
        float detail = sin(95.*q.x+21.*q.y)*sin(77.*q.y+17.*q.x);
        nostrilShade = (1.-smoothstep(.42,1.14,r))*leather;
        vec3 pigment = uLeather*(.4+.55*lip+.21*rim+.07*detail)*(1.-.94*nostrilShade);
        diffuseColor.rgb = mix(diffuseColor.rgb,pigment,leather);
      }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.directSpecular *= 1.-.97*nostrilShade;
        reflectedLight.indirectSpecular *= 1.-.97*nostrilShade;`)
  }
}

const eyelids = {
  dog:0x795b43, 'dog-husky':0x68696a, fox:0x854527, wolf:0x5a4d42,
  horse:0x663d25, 'horse-white':0x746159, donkey:0x675348, cow:0x604130, bull:0x312523,
  alpaca:0x463229, deer:0x64402d, stag:0x78523b,
}
function finishEyes(T, parts, [pigment,rx,ry], id, rims) {
  // White on the canines is a full outer ring. On ungulates it's a tiny
  // authored catchlight. Exclude that spot from the aperture measurement.
  const extent = new T.Box2(), point = new T.Vector2()
  for (const mesh of parts) {
    if (/white/i.test(mesh.material.name) && !/^Eyes_/i.test(mesh.material.name)) continue
    const p = mesh.geometry.attributes.position
    for (let i=0; i<p.count; i++) extent.expandByPoint(point.set(p.getZ(i)-Math.abs(p.getX(i)),p.getY(i)))
  }
  const size = extent.getSize(new T.Vector2()), centre = extent.getCenter(point)
  if (Math.min(size.x,size.y) < 1e-5) return
  const chart = new T.Vector4(centre.x,centre.y,2/size.x,2/size.y)
  const closure = {value:0}
  // The baked glint is a whole polygon. Shade across it as part of the
  // globe and leave the small round reflection to the common shader.
  for (const mesh of parts.concat(rims)) {
    const mat = mesh.material
    const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => key + '|animal-iris'
    mat.onBeforeCompile = function(shader, renderer) {
      compile.call(this,shader,renderer)
      shader.uniforms.irisChart = {value:chart}
      shader.uniforms.irisTint = {value:new T.Color(pigment)}
      shader.uniforms.pupilAxes = {value:new T.Vector2(rx,ry)}
      shader.uniforms.uLid = {value:new T.Color(eyelids[id])}
      shader.uniforms.uClosure = closure
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec4 irisChart; varying vec2 vIris;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vIris = (vec2(position.z-abs(position.x),position.y)-irisChart.xy)*irisChart.zw;`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <aomap_fragment>',`${cornea}
          reflectedLight.directSpecular *= aperture;
          reflectedLight.indirectSpecular *= aperture;`)
        .replace('#include <common>', '#include <common>\nvarying vec2 vIris; uniform vec3 irisTint, uLid; uniform vec2 pupilAxes; uniform float uClosure;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        float aperture = 1.;
        float irisBlur = clamp(length(fwidth(vIris))*.5,.025,.65);
        if (abs(vIris.y)<1.6 && abs(vIris.x)<1.6) {
          vec2 uv = vIris;
          float radius = length(uv), pupil = length(uv/pupilAxes);
          float blur = irisBlur;
          float edge = clamp(blur/min(pupilAxes.x,pupilAxes.y),.05,.8);
          float ring = smoothstep(1.-edge,1.+edge,pupil)*(1.-smoothstep(.66-blur,.97+blur,radius));
          // A dark palpebral rim rounds the polygonal corners of the orbit.
          float border = abs(uv.y+.085*uv.x) + uv.x*uv.x*.58;
          ring *= 1.-smoothstep(.6-blur,1.+blur,border);
          vec2 ray = uv/max(.001,radius);
          float fibres = sin(55.*ray.y+4.*sin(27.*ray.x)) * sin(35.*ray.x+3.*radius);
          float lid = .86-.59*smoothstep(-.32,.68,vIris.y);
          lid *= 1.-.39*smoothstep(.42,.85,abs(vIris.y));
          lid *= 1.+.2*fibres*(1.-smoothstep(.03,.14,blur));
          diffuseColor.rgb = mix(vec3(.004,.003,.003),irisTint*lid,ring);
          float spot = length(vIris-vec2(-.21,.26));
          diffuseColor.rgb += vec3(.72,.76,.8)*(1.-smoothstep(.05,.12+blur,spot))*(1.-smoothstep(.13,.5,blur));
          float arch = max(0.,1.-uv.x*uv.x);
          float h = uv.y+.14*uv.x;
          float upper = mix(.94,-.22,uClosure)*arch;
          float lower = mix(-.87,-.22,uClosure)*arch;
          float width = .055+blur;
          aperture = max(0.,smoothstep(-width,width,h-lower)-smoothstep(-width,width,h-upper));
          float rim = min(abs(h-upper),abs(h-lower));
          // A canine lower lid merges into short facial fur. Let it pick up
          // more bounce light and keep the contact shadow under the top lid.
          float canine = step(.5,pupilAxes.y);
          float lowerLight = canine*(1.-uClosure)*smoothstep(.0,.32,lower+.34-h);
          vec3 skin = uLid * mix(.12+.25*lowerLight,1.+.22*lowerLight,smoothstep(.025,.25,rim));
          diffuseColor.rgb *= 1.-.33*canine*(1.-smoothstep(.0,.48,upper-h));
          skin *= 1.+.23*arch*exp(-abs(h-.21)*4.);
          diffuseColor.rgb = mix(skin,diffuseColor.rgb,aperture);
        }`)
    }
  }
  // Both eyes and all of their split primitives close together. The clock
  // is absolute so seeking and pausing do not accumulate extra blinks.
  const period = 3.08+rx*2.08, duration = ry>.5 ? .226 : .301
  return (time,seed) => {
    const t = time+period*seed-1.42-.43*ry
    const cycle = Math.round(t/period)
    const u = (t-period*(cycle+.106*Math.sin(2.36*cycle)))/duration
    closure.value = T.MathUtils.smoothstep(u,0,.32)*(1-T.MathUtils.smoothstep(u,.53,1))
  }
}

// Bake the darker mantle and lighter underparts once. Keep the colour
// continuous between primitives, preserving the source alpha and socks.
function mantle(T, meshes, bounds, strength, shadeAt) {
  const height = bounds.max.y-bounds.min.y
  if (!height) return
  const tone = new T.Color()
  for (const {geometry,material} of meshes) {
    const {position,color} = geometry.attributes
    const tint = color ?? new T.Float32BufferAttribute(position.count*3,3)
    for (let i=0; i<position.count; i++) {
      const h = (position.getY(i)-bounds.min.y)/height
      const shade = strength*T.MathUtils.smoothstep(h,.18,.38) *
        (.65-1.55*T.MathUtils.smoothstep(h,.39,.75))
      const k = color && material.vertexColors ? color : null
      tone.setRGB((k?.getX(i) ?? 1)*(1+shade*.82),(k?.getY(i) ?? 1)*(1+shade),(k?.getZ(i) ?? 1)*(1+shade*1.12))
      shadeAt(position.getX(i), position.getY(i), position.getZ(i), tone)
      tint.setXYZ(i,tone.r,tone.g,tone.b)
    }
    geometry.setAttribute('color',tint)
    material.vertexColors = true
  }
}
