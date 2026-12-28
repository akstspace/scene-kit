import { breeds } from './pelage/index.mjs'
import { cornea } from './animal-contour.mjs'

// Eye: lateral ray at (forward,height), radius, forward component of gaze.
// Nose: height, half-width, half-height, depth and colour. Mouth: centre of
// the arc in the jaw, lip height and corner rise. Ear: probe point and size.
const heads = {
  'dog-pug': { eye: [1.78,2.38,.107,.9], nose: [2.204,.133,.079,.049,0x231e21], mouth: [1.715,2.056,-.014], ear: [.49,1.62,2.32,.08,.14], rim: 0x50342b, iris: 0x3c261b },
  'cow-spotted': { eye: [4.42,4.52,.139,.55], nose: [3.713,.423,.204,.145,0xb96e70], mouth: [4.91,3.54,.063], ear: [.81,3.95,4.77,.202,.09], rim: 0x3c322e, iris: 0x633f2c },
  sheep: { eye: [2.92,3.85,.108,.54], nose: [3.35,.174,.107,.079,0x242123], mouth: [3.08,3.22,.077], ear: [.49,2.19,4.22,.175,.064], rim: 0x443832, iris: 0x836043 },
  llama: { eye: [2.19,5.345,.088,.44], nose: [4.99,.122,.079,.065,0x443938], mouth: [2.59,4.922,.045], ear: [.32,1.8,5.846,.056,.19], rim: 0x48382f, iris: 0x734127 },
  pig: { eye: [4.032,2.67,.121,.53], nose: [2.356,.391,.229,.117,0xca7e83], mouth: [4.38,2.115,.046], ear: [.811,4.36,3.164,.227,.113], rim: 0x965e5d, iris: 0x66371f },
  zebra: { eye: [4.023,6.06,.135,.47], nose: [5.212,.271,.194,.118,0x353236], mouth: [4.58,5.075,.157], ear: [.51,3.98,6.81,.096,.167], rim: 0x322c29, iris: 0x503322 }
}

// Project the eye grid onto just the nearby coat triangles. Keep the same
// interpolated normals as the coat, including across material boundaries.
function socket(T, meshes, centre, out, r) {
  const faces = [], bounds = new T.Box3(), near = new T.Sphere(centre,2*r)
  for (const {geometry} of meshes) {
    const {position,normal} = geometry.attributes, index = geometry.index
    const a = new T.Vector3(), b = a.clone(), c = a.clone()
    for (let k = 0; k < index.count; k += 3) {
      const i = index.getX(k), j = index.getX(k+1), l = index.getX(k+2)
      a.fromBufferAttribute(position,i); b.fromBufferAttribute(position,j); c.fromBufferAttribute(position,l)
      if (!bounds.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c).intersectsSphere(near)) continue
      faces.push({ triangle:new T.Triangle(a.clone(),b.clone(),c.clone()),
        normals:[i,j,l].map(n => new T.Vector3().fromBufferAttribute(normal,n)) })
    }
  }
  const ray = new T.Ray(centre.clone(),out.clone().negate()), hit = new T.Vector3()
  return point => {
    ray.origin.copy(point).addScaledVector(out,1.5*r)
    let best = Infinity, normal = out.clone()
    for (const {triangle, normals} of faces) {
      if (!ray.intersectTriangle(triangle.a,triangle.b,triangle.c,true,hit)) continue
      const depth = ray.origin.distanceToSquared(hit)
      if (depth >= best) continue
      best = depth
      point.copy(hit)
      triangle.getInterpolation(hit,...normals,normal).normalize()
    }
    return {point,normal}
  }
}

export function animalFace(T, meshes, id) {
  const { eye, nose, mouth, rim, iris } = heads[id]
  const pig = id === 'pig', pug = id === 'dog-pug'
  const V = (x,y,h) => new T.Vector3(x,y,-h)
  const up = V(0,0,1), forward = V(0,1,0)
  // Identity transforms put all probes in the same frame as the bind pose.
  const surfaces = meshes.map(m => new T.Mesh(m.geometry,m.material))
  function surface(origin, normal) {
    const ray = new T.Raycaster(origin.clone().addScaledVector(normal, 2), normal.clone().negate())
    const hit = ray.intersectObjects(surfaces, false)[0]
    if (!hit) throw new Error(`${id} face probe missed at ${origin.toArray()}`)
    return hit
  }

  // Sculpt both tapered nasal cavities directly into one leather surface.
  // The back half sinks into the coat; the cavity floors stay ahead of it.
  const vertices = [], normals = [], colors = [], indices = [], closed = [], roughness = [], irisUV = []
  const [nh,w,h,d,leather] = nose
  const tip = surface(V(0,mouth[0],nh), forward).point
  const bovine = id === 'cow-spotted', zebra = id === 'zebra', llama = id === 'llama'
  const skin = new T.Color(leather), shadow = new T.Color(pig || bovine ? 0x32191a : 0x0b0808)
  const snoutTint = pig && new T.Color(.438,.186,.194)
  const pad = new T.SphereGeometry(1,80,40), p = pad.attributes.position
  // Half spacing, slope, width and height in local nasal coordinates.
  const [spacing,slope,flare,aperture] = pig ? [.422,.017,.138,.395]
    : bovine ? [.611,.132,.179,.37] : zebra ? [.607,.094,.157,.536]
    : llama ? [.51,.148,.134,.427] : pug ? [.514,.094,.185,.38] : [.475,.123,.155,.39]
  for (let j = 0; j < p.count; j++) {
    // Sphere +Z becomes forward, +Y becomes height. Bias the sampling
    // towards the front by compressing longitudes around the nose bridge.
    const v = p.getY(j), theta = Math.atan2(p.getX(j),p.getZ(j))
    const a = theta - .485*Math.sin(theta), latitude = Math.sqrt(Math.max(0,1-v*v))
    const x = latitude*Math.sin(a), front = latitude*Math.cos(a)
    const rise = (v-(bovine ? .155 : .074))/aperture
    const offset = Math.abs(x)-spacing-rise*slope
    const width = flare*Math.max(.5,1+rise*(pig ? .095 : .31))
    const distance = Math.hypot(offset/width,rise)
    const hole = front > 0 ? 1-T.MathUtils.smoothstep(distance,.5,1.18) : 0
    const wing = Math.exp(-15*(distance-1.21)**2)*Math.max(0,front)
    const bridge = Math.exp(-85*x*x)*Math.max(0,-v)*Math.max(0,front)
    let lateral = x, height = v, depth = front
    if (pig) {
      // Keep the rooting disc flat. Ease its rolled rim out into the
      // cheeks before the back of the pad disappears into the coat.
      lateral *= 1+.115*v+.15*v*v
      height += .075*x*x-.055*v**3
      const root = T.MathUtils.smoothstep(-front,-.15,.58)
      lateral *= 1+.17*root
      height *= 1+.105*root
      depth = (front < 0 ? 2.64*front : 1-(1-front)**3) - .31*v
      depth += .1*Math.exp(-32*(front-.51)**2) - .5*hole
    } else if (bovine) {
      // Broad upper lip and paired raised nostril wings. Set the top of
      // the leather back into the slope of the white bridge.
      lateral *= 1+.22*v*v-.037*v
      height += .13*x*x-.093*Math.exp(-16*x*x)*v*v
      depth = (front < 0 ? 2.42*front : front*(1.14-.35*front)) - .38*v*v - .155*v
      depth += .22*wing-.435*hole-.23*bridge
    } else {
      // Small ruminant and canine noses taper to a cleft; the zebra's
      // long nares sit high and wide on the sides of the dark muzzle.
      lateral *= 1+v*(pug ? .31 : zebra ? .06 : .245)
      height += (llama ? .19 : .115)*x*x
      depth = (front < 0 ? 2.08 : .82)*front + .135*wing-.354*hole
      depth -= (llama ? .31 : .18)*bridge + (zebra ? .16 : .085)*v
    }
    p.setXYZ(j,tip.x+w*lateral,tip.y+d*depth,tip.z-h*height)
    const grain = .047*Math.sin(44*x)*Math.sin(38*v)
    const tint = skin.clone().multiplyScalar(.865+.106*v+grain-.38*bridge+.14*wing)
    if (pig) tint.lerp(snoutTint,T.MathUtils.smoothstep(-front,-.22,.42))
    if (bovine) {
      tint.multiplyScalar(1-.14*T.MathUtils.smoothstep(-front,0,.68))
      tint.g *= 1+.094*Math.sin(8*x+3*v)*Math.cos(6*v)
    }
    tint.lerp(shadow,Math.min(1,hole*1.21))
    colors.push(...tint.toArray())
    roughness.push(.38 + .29 * hole)
    irisUV.push(0,0,0)
  }
  pad.computeVertexNormals()
  vertices.push(...p.array); closed.push(...p.array)
  normals.push(...pad.attributes.normal.array); indices.push(...pad.index.array)
  const [y,z,r,gaze] = eye
  const flat = id === 'sheep' || id === 'cow-spotted' || id === 'zebra'
  const axes = new T.Vector2(pug ? .398 : zebra ? .48 : .423,flat ? .17 : pug ? .38 : .39)
  const socketCentre = new T.Vector3()
  for (const s of [-1,1]) {
    const side = V(s,0,0)
    const hit = pug ? surface(V(s*.242,0,z),forward) : surface(V(0,y,z),side)
    const centre = hit.point
    const out = V(s*Math.sqrt(1-gaze*gaze),gaze,0).lerp(hit.normal,.72).normalize()
    const across = up.clone().cross(out).normalize(), vertical = out.clone().cross(across)
    const project = socket(T,meshes,centre,out,r)
    socketCentre.addScaledVector(new T.Vector3(Math.abs(centre.x),centre.y,-centre.z),.5)
    // A continuous patch spans both lids and the visible cornea. All iris
    // rows collapse onto the same lash line at full closure, including the
    // glint; the upper lid covers about two thirds of the opening.
    const fullLids = pug || bovine
    const columns = 33, rows = 19, start = vertices.length / 3
    for (let i = 0; i < columns; i++) {
      const t = 2*i/(columns-1)-1, arch = 1-t*t, tilt = s*t*.108
      const lower = tilt - arch*.448, upper = tilt + arch*(pug ? .535 : .49)
      const seam = tilt - arch*.15
      function point(height, edge, blink) {
        const fit = project(centre.clone().addScaledVector(across,1.03*r*t).addScaledVector(vertical,r*height))
        const bulge = blink ? .035 : .105 - .19*(height-tilt)**2
        // Round the tissue on either side of the unchanged lash line.
        const roll = blink && fullLids ? .16*edge*(1-edge)*arch : 0
        const lift = .027 + arch*bulge*(1-edge) - .052*edge**3 - .04*t**16 + roll
        fit.point.addScaledVector(out,r*lift)
        return fit
      }
      const lash = point(seam,0,true).point
      for (let j = 0; j < rows; j++) {
        const v = (j-3)/12, eyeRow = j >= 3 && j <= 15
        const edge = eyeRow ? 0 : (v < 0 ? -v : v-1)*4
        const band = edge*Math.sqrt(arch)*(v < 0 ? -.17 : .235)
        const height = T.MathUtils.lerp(lower,upper,T.MathUtils.clamp(v,0,1))+band
        const open = point(height,edge,false)
        vertices.push(...open.point.toArray())
        const closedBand = fullLids ? band*(v < 0 ? 1.48 : 1.96) : band
        closed.push(...(eyeRow ? lash : point(seam+closedBand,edge,true).point).toArray())
        if (fullLids && !eyeRow) {
          open.normal.addScaledVector(vertical,(v < 0 ? -.21 : .31)*arch*edge).normalize()
        }
        normals.push(...open.normal.toArray())
        let colour = rim
        if (eyeRow) {
          const pupil = (t/axes.x)**2 + (height/axes.y)**2
          const glint = (t+.18)**2 + (height-.216)**2 < .0055
          colour = glint ? 0xfff9ef : pupil < 1 ? 0x0d0a0c : t*t+height*height < .368 ? iris : 0x1b1416
        }
        if (j === 3 || j === 15 || j === 16) colour = 0x140f10
        if (fullLids && j === 17) colour = pug ? 0x694736 : 0x514342
        colors.push(...new T.Color(colour).toArray())
        irisUV.push(t,height,eyeRow ? 1 : 0)
        roughness.push(j > 3 && j < 15 ? .17 : .69)
        const a = start + i*rows + j
        if (i+1 < columns && j+1 < rows) indices.push(a,a+rows,a+1,a+1,a+rows,a+rows+1)
      }
    }

  }
  for (const mesh of meshes) markings(T,mesh.material,id,socketCentre)
  if (borders[id]) blendMarkings(meshes,id)
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  const blink = new T.Float32BufferAttribute(closed,3)
  blink.name = 'blink'
  g.morphAttributes.position = [blink]
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('faceRoughness',new T.Float32BufferAttribute(roughness,1))
  g.setAttribute('irisUV',new T.Float32BufferAttribute(irisUV,3))
  g.setIndex(indices)
  const face = new T.Mesh(g,new T.MeshStandardMaterial({ vertexColors:true, roughness:.89, metalness:0 }))
  face.material.onBeforeCompile = shader => {
    shader.uniforms.pupilAxes = {value:axes}
    shader.uniforms.irisTint = {value:new T.Color(iris)}
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float faceRoughness; varying float vFaceRough; attribute vec3 irisUV; varying vec3 vEye;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFaceRough = faceRoughness; vEye = irisUV;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFaceRough; varying vec3 vEye; uniform vec2 pupilAxes; uniform vec3 irisTint;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        // The entire patch contracts with the blink morph. Resolve the
        // pupil in continuous coordinates instead of a few vertex colours.
        float eyeBlur = clamp(.48*length(fwidth(vEye.xy)),.012,.5);
        if (vEye.z>.5) {
          float radius = length(vEye.xy);
          float pupil = (length(vEye.xy/pupilAxes)-1.)*min(pupilAxes.x,pupilAxes.y);
          float ring = smoothstep(-eyeBlur,eyeBlur,pupil)*(1.-smoothstep(.48-eyeBlur,.68+eyeBlur,radius));
          float cover = smoothstep(.0,.47,vEye.y+.27*vEye.x*vEye.x);
          float edge = 1.-smoothstep(.23,.48,abs(vEye.y)+.4*vEye.x*vEye.x);
          vec2 ray = vEye.xy/max(.001,radius);
          float grain = sin(ray.y*41.+sin(ray.x*46.)*3.)*(1.-smoothstep(.016,.09,eyeBlur));
          vec3 colour = mix(vec3(.005,.003,.003),irisTint*(.85+.17*grain-.57*cover),ring*edge);
          float catchlight = length(vEye.xy-vec2(-.18,.216));
          colour += vec3(.87,.9,.95)*(1.-smoothstep(.014,.064+eyeBlur,catchlight))*.062/(.062+eyeBlur);
          diffuseColor.rgb = mix(diffuseColor.rgb,colour,smoothstep(.5,.97,vEye.z));
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFaceRough;')
      .replace('#include <aomap_fragment>',`${cornea}
        // The large, forward-facing pug eyes reflect the whole sky. Keep
        // the small key glint and the darker pupil under a thin tear film.
        if (pupilAxes.x < .41 && vEye.z > .5) {
          reflectedLight.indirectSpecular *= .18;
          reflectedLight.directSpecular *= .46;
        }`)
  }
  face.material.customProgramCacheKey = () => 'animal-eye-and-muzzle'
  face.name = `${id}-face`
  face.castShadow = face.receiveShadow = true
  face.frustumCulled = false
  face.renderOrder = meshes[0].renderOrder
  return face
}

// Paint creases in bind coordinates, interpolated over the actual triangles.
// Skinning and breathing move them with the coat without any offset surfaces.
function markings(T, material, id, socketCentre) {
  const { mouth, ear, eye } = heads[id]
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey()
  material.roughness = .92
  material.metalness = 0
  material.customProgramCacheKey = () => `${key}|markings:${id}`
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this,shader,renderer)
    shader.uniforms.jawFit = {value:new T.Vector4(...mouth,eye[2])}
    shader.uniforms.socketCentre = {value:socketCentre}
    shader.uniforms.earFit = {value:new T.Vector3(...ear.slice(0,3))}
    shader.uniforms.earSize = {value:new T.Vector2(...ear.slice(3))}
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 coatBind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ncoatBind = vec3(position.xy,-position.z);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        #define KIT_COAT_MASK
        float kitCoatMask = 1.;
        varying vec3 coatBind;
        uniform vec3 socketCentre;
        uniform vec4 jawFit;
        uniform vec3 earFit;
        uniform vec2 earSize;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 q = coatBind;
        q.x = abs(q.x);
        float rad = jawFit.w;
        ${id === 'dog-pug' ? `
        // The source muzzle has a separate, solid brown material. Repaint
        // both sides of that boundary together, leaving the hanging ears.
        if (q.y>1.38 && q.z>1.62 && q.x<0.44) {
          float faceArea = smoothstep(1.38,1.61,q.y)*smoothstep(1.62,1.81,q.z)*
            (1.0-smoothstep(0.366,0.44,q.x));
          float muzzle = length((q.xz-vec2(0.0,2.095))/vec2(0.333,0.252));
          float bridge = length((q.xz-vec2(0.0,2.26))/vec2(0.133,0.135));
          float mask = 1.0-smoothstep(0.75,1.24,min(muzzle,bridge));
          float orbit = length((q.xz-vec2(0.24,2.38))/vec2(0.165,0.123));
          float brow = 1.0-smoothstep(0.45,1.43,orbit);
          vec3 fawn = vec3(0.62,0.46,0.242);
          vec3 pigment = mix(fawn,vec3(0.065,0.034,0.021),max(mask,0.92*brow));
          diffuseColor.rgb = mix(diffuseColor.rgb,pigment,faceArea);
          float fold = (q.z-2.502+0.075*q.x+0.019*sin(q.x*20.0))*61.0;
          diffuseColor.rgb *= 1.0-0.32*faceArea*exp(-fold*fold);
          float cleft = q.x/0.009;
          diffuseColor.rgb *= 1.0-0.78*exp(-cleft*cleft)*smoothstep(1.78,1.86,q.y)*
            smoothstep(2.045,2.067,q.z)*(1.0-smoothstep(2.13,2.165,q.z));
        }` : ''}
        ${id === 'cow-spotted' ? `
        // Paint across all three source materials along the slope of the lip.
        float reach = q.y-0.94*(q.z-3.63)+0.012*sin(22.0*q.z+9.0*q.x);
        float leather = smoothstep(4.70,5.22,reach)*(1.0-smoothstep(3.82,4.04,q.z));
        float blush = sin(17.0*q.y+9.0*q.x)*cos(24.0*q.z-5.0*q.x);
        vec3 pink = vec3(0.405,0.133,0.144)+vec3(0.024,0.017,0.012)*blush;
        vec3 coat = mix(vec3(0.024,0.021,0.022),vec3(0.64),1.0-smoothstep(0.26,0.39,q.x));
        float blend = smoothstep(4.69,4.89,reach)*(1.0-smoothstep(3.85,4.02,q.z))*smoothstep(4.49,4.76,q.y);
        diffuseColor.rgb = mix(diffuseColor.rgb,mix(coat,pink,leather),blend);` : ''}
        ${id === 'pig' ? `
        float leather = smoothstep(4.61,5.10,q.y)*(1.0-smoothstep(2.54,2.81,q.z));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.438,0.186,0.194),leather);` : ''}
        // A feathered socket remains on the coat as the lids close.
        vec3 socketOffset = (q-socketCentre)/rad;
        float socketDist = length(socketOffset*vec3(0.88,0.88,1.4));
        // The small runtime rigs share broad material slots between coat,
        // legs and head. Bound hair by anatomy, in unposed source units.
        kitCoatMask = smoothstep(.8, 1.24, socketDist);
        ${['cow-spotted','llama','zebra','sheep'].includes(id) ? `
          float hoof = 1. - smoothstep(.13, .31, q.z);
          kitCoatMask *= 1. - hoof;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.047,.036,.028), hoof * .65);` : ''}
        ${id==='sheep' ? `
          // Follow the cleft up the front wall of each moving hoof. Taper
          // the shadow at the coronet and integrate across distant pixels.
          vec2 toe = q.xy - (q.y>0. ? vec2(.841,1.29) : vec2(.70,-1.57));
          float split = abs(toe.x + .028*toe.y);
          float pixel = min(.09,fwidth(toe.x));
          float cleft = 1.-smoothstep(.004,.023+pixel*.6,split);
          float wall = smoothstep(.034,.12,toe.y)*(1.-smoothstep(.109,.201,q.z));
          diffuseColor.rgb *= 1.-.84*wall*cleft*(.026/(.026+.42*pixel));` : ''}
        ${id === 'dog-pug' ? 'kitCoatMask *= 1. - smoothstep(1.71, 1.89, q.y) * (1. - smoothstep(.14, .26, length(q.xz - vec2(0.,2.15))));' : ''}
        diffuseColor.rgb *= 0.47+0.53*smoothstep(0.64,1.47,socketDist);
        if (q.y > jawFit.x - rad && abs(q.z-jawFit.y) < 2.0*rad) {
          float t = clamp(atan(q.x, q.y-jawFit.x)/1.62,0.0,1.0);
          float curve = jawFit.y + jawFit.z*t*t - ${id === 'dog-pug' ? '0.095' : '0.14'}*rad*sin(t*3.141593);
          float lip = abs(q.z-curve)/rad;
          float taper = 1.0-smoothstep(${id === 'dog-pug' ? '0.46,0.78' : '0.65,0.98'},t);
          float seam = 1.0-smoothstep(0.015,0.14*taper+0.022,lip);
          diffuseColor.rgb *= 1.0-taper*(0.66*seam+0.20*exp(-lip*lip*8.0));
          ${id === 'dog-pug' ? `
          float lowerLip = (q.z-curve+0.024)/0.014;
          diffuseColor.rgb += vec3(0.023,0.012,0.01)*taper*exp(-lowerLip*lowerLip);` : ''}
        }
        vec3 localEar = q-earFit;
        vec2 uvEar = localEar.${['sheep','pig','dog-pug'].includes(id) ? 'yz' : 'xz'}/earSize;
        uvEar.y += 0.18*uvEar.x;
        float hollow = (1.0-smoothstep(0.26,1.14,length(uvEar))) *
          (1.0-smoothstep(0.52,1.35,length(localEar)/max(earSize.x,earSize.y)));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.21,0.079,0.063),0.38*hollow);
      }`)
      .replace('#include <normal_fragment_begin>', `
        roughnessFactor = mix(.55, roughnessFactor, kitCoatMask);
        #include <normal_fragment_begin>`)
  }
}

// Opposite sides of each pattern and their transition widths in source
// units. Keep the narrow stripes distinct even below the knees.
const borders = {
  sheep:['Black',.112,.085], llama:['Brown',.114,.131],
  'cow-spotted':['Black',.069,.074], zebra:['Black',.038,.036],
}
function blendMarkings(meshes,id) {
  const [name,cuff,body] = borders[id]
  const light = meshes.find(m => m.material.name === 'White')?.material.color
  const dark = meshes.find(m => m.material.name === name)?.material.color
  if (!light || !dark) return
  for (const {geometry,material} of meshes) {
    if (!geometry.hasAttribute('markingEdge')) continue
    const compile = material.onBeforeCompile, cache = material.customProgramCacheKey()
    material.customProgramCacheKey = () => `${cache}|markings-edge`
    material.onBeforeCompile = function(shader, renderer) {
      compile.call(this,shader,renderer)
      shader.uniforms.darkFur = {value:dark}
      shader.uniforms.lightFur = {value:light}
      shader.uniforms.borderWidth = {value:[cuff,body]}
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float markingEdge; varying float vMarkingEdge;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMarkingEdge = markingEdge;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 darkFur, lightFur; uniform vec2 borderWidth; varying float vMarkingEdge;')
        .replace('#include <map_fragment>', `
          float fibrePixel = length(fwidth(coatBind));
          if (abs(vMarkingEdge) < .19) {
            float body = smoothstep(1.7,2.3,coatBind.z);
            vec2 p = coatBind.xy+vec2(.11,-.19)*coatBind.z;
            vec2 q = coatBind.xz+vec2(-.15,.26)*coatBind.y;
            float locks = .023*sin(29.*p.x + 17.*p.y + 1.3*sin(34.*p.y)) + .014*sin(49.*p.y - 36.*p.x);
            float tufts = .023*sin(29.*q.x + 17.*q.y + 1.3*sin(34.*q.y)) + .014*sin(49.*q.y - 36.*q.x);
            float tips = .018*sin(167.*p.x + 103.*p.y)*sin(67.*q.x - 156.*q.y);
            float width = mix(borderWidth.x,borderWidth.y,body);
            ${id==='cow-spotted' ? `
            // Tighten the blaze on the nose where the hair grows short.
            // The broad flank transition otherwise streaks across the face.
            float blaze = smoothstep(3.88,4.44,coatBind.y)*smoothstep(3.5,4.,coatBind.z);
            width *= 1.-.44*blaze;` : ''}
            // Jitter is a fraction of the local blend. The narrow muzzle
            // stripes must survive even where every vertex is on a seam.
            float d = vMarkingEdge + width*width*(mix(locks,tufts,body)*77.*(1.-smoothstep(.028,.08,fibrePixel)) + tips*90.*(1.-smoothstep(.006,.021,fibrePixel)));
            float pale = smoothstep(-.88*width,1.12*width,d);
            // Mix perceptually before applying the existing vertex tint and grain.
            vec3 dye = mix(sqrt(darkFur),sqrt(lightFur),pale);
            diffuseColor.rgb = dye*dye;
          }
          #include <map_fragment>`)
    }
  }
}

// Corrections in source units. Deform the welded points before calculating
// shading normals so bordering patches still meet. Never move a sole down.
function contour(T, points, id) {
  const ramp = T.MathUtils.smoothstep
  // Fit each footprint separately. Round the corners in plan view, then
  // tuck the bottom edge in slightly. Leave every contact height intact.
  const soles = Array.from({length:4}, () => new T.Box3())
  const foot = p => soles[(p.y > 0 ? 2 : 0) + (p.x > 0 ? 1 : 0)]
  for (const p of points) if (-p.z < .09) foot(p).expandByPoint(p)
  for (const b of soles) {
    const c = b.getCenter(new T.Vector3()), half = b.getSize(new T.Vector3()).multiplyScalar(.5)
    const top = .9*(half.x+half.y)
    for (const p of points) {
      if (-p.z >= top || foot(p) !== b) continue
      const dx = (p.x-c.x)/half.x, dy = (p.y-c.y)/half.y
      const edge = 1-ramp(-p.z,.045,top)
      const tuck = .11*(1-ramp(-p.z,.005,top*.38))
      const sheep = id==='sheep'
      const round = 1 - edge*(tuck + (sheep ? .31 : .215)*ramp(Math.hypot(dx,dy),.96,1.42))
      p.x = c.x + (p.x-c.x)*round
      p.y = c.y + (p.y-c.y)*round
      if (sheep) {
        // A cloven hoof has a narrower heel and projects a little ahead of
        // the pastern. Keep the two toes together where they meet the ankle.
        p.x = c.x + (p.x-c.x)*(1-.18*edge*(1-ramp(dy,-.94,.26)))
        p.y += edge*(.037*ramp(dy,-.35,.8)-.041*Math.exp(-24*dx*dx)*ramp(dy,.28,.8))
      }
    }
  }
  for (const p of points) {
    const { x, y } = p, h = -p.z
    if (id === 'llama') {
      // Long, inward-curving ears taper to a tip above the crown.
      const ear = ramp(Math.abs(x),.192,.264)*(1-ramp(y,1.91,2.025))*ramp(h,5.52,5.81)
      const flare = Math.sin(ear*Math.PI)
      p.z -= .246*ear
      p.x += Math.sign(x)*(ear*(.131-.169*ear) + (Math.abs(x)-.302)*flare*.92)
      p.y += ear*(.103*ear-.064) + (y-1.812)*flare*.44
    }
    if (id === 'zebra' && h>6.5 && y>3.64) {
      // Spread the cup about its inclined axis. Round off the spear-shaped
      // tip, keeping the root and the adjoining stripe fixed.
      const ear = ramp(h,6.5,6.73)*ramp(Math.abs(x),.22,.34)
      const centre = .49+.22*(h-6.75)
      p.x += Math.sign(x)*ear*((Math.abs(x)-centre)*.36-.04*ramp(h,6.9,7.04))
      // Give the inner cup depth when the ear crosses the camera edge-on.
      // A slight outward cant reveals the far rim from either profile.
      const side = Math.abs(x)-centre, mid = 3.958+.31*(h-6.75)
      p.y += ear*(.55*(y-mid)-.36*side + .035*ramp(Math.abs(side),.025,.126))
      p.z += ear*(.48*Math.max(0,h-6.91)+.026*ramp(Math.abs(side),.056,.145)*ramp(h,6.8,6.95))
    }
    if (id === 'dog-pug') {
      // Fill the throat down to the chest and roll the square corners
      // of the jaw into the neck. Fade out above the shoulder joints.
      const neck = ramp(y,.46,1.08)*(1-ramp(y,1.47,1.8))*ramp(h,1.12,1.48)*(1-ramp(h,1.68,2.04))
      p.x *= 1+.15*neck
      p.y += .083*neck*ramp(y,.96,1.4)
      const jaw = ramp(y,1.31,1.62)*(1-ramp(y,1.69,1.87))*ramp(h,1.39,1.61)*(1-ramp(h,1.76,1.96))
      const corner = ramp(Math.abs(x),.15,.51)
      p.y -= jaw*(.035+.067*corner)
      p.z += jaw*(.049-.087*corner)
      const mask = ramp(y,1.52,1.93)*ramp(h,1.38,1.6)*(1-ramp(h,2.17,2.37))
      p.y -= mask*(.098+.019*Math.cos(17*x))
      p.x *= 1-.125*mask
      p.z += (h-2.11)*.19*mask
      // Tuck the throat behind the jowls. Let the fold rise at the sides
      // and fade into the chest above the front leg weights.
      const bib = ramp(y,1.05,1.51)*ramp(h,1.3,1.53)*(1-ramp(h,1.77,1.88))*
        (1-ramp(Math.abs(x),.39,.55))
      const crease = (h-1.68-.45*x*x)/.083
      const fold = Math.exp(-crease*crease)
      p.x *= 1-bib*(.068+.077*fold)
      p.y -= bib*(.029+.061*fold)
    } else if (id === 'llama' && y > 1.7 && h > 4.2) {
      // Ease the inside corner where the vertical neck meets the jaw.
      // Move both sides of the brown/white seam together.
      const throat = ramp(y,1.7,2.01)*(1-ramp(y,2.05,2.38))*
        ramp(h,4.2,4.87)*(1-ramp(h,4.87,5.15))
      p.y += .068*throat
      p.z += .092*throat
      const lip = ramp(y,2.4,2.79)*(1-ramp(h,5.02,5.16))
      p.x *= 1+.12*lip
      // Keep the underside rounded and set it back from the upper lip.
      p.y -= .012*lip*(1-ramp(h,4.87,4.98))
      p.z -= .62*ramp(y,2.4,2.66)*Math.max(0,4.855-h)
    } else if (id === 'sheep' && y > 3 && h > 2.9) {
      const jaw = ramp(y,3,3.39)*(1-ramp(h,3.23,3.43))
      p.x *= 1-.13*jaw
      p.z -= .04*jaw*ramp(Math.abs(x),.05,.2)
      p.y += .028*jaw
      // A narrow strip of centreline triangles hangs below the chin.
      // Compress its depth while keeping the overlapping rows ordered.
      p.z -= .92*ramp(y,3,3.18)*Math.max(0,3.148-h)
    } else if (id === 'zebra' && y > 4.52) {
      const jaw = ramp(y,4.52,4.87)*(1-ramp(h,5.13,5.42))
      p.x *= 1+.09*jaw
      p.y += .055*jaw*(1-ramp(h,5.02,5.18))
      p.z -= .044*jaw*ramp(Math.abs(x),.07,.23)
    } else if (id === 'llama' && h < 1.55) {
      const lower = ramp(h,.15,.65) * (1-ramp(h,1.08,1.55))
      const centre = y > 0 ? .9 : -1.47
      p.x += (x - Math.sign(x)*(y > 0 ? .59 : .51)) * .39 * lower
      p.y += (y-centre) * .32 * lower
    } else if (id === 'sheep' && h < 1.14) {
      // Bring the pronounced rearward ankle corner towards the shin axis.
      const ankle = ramp(h,.14,.45) * (1-ramp(h,.64,1.14))
      p.y += (y < 0 ? .113 : .066) * ankle
    } else if (id === 'zebra' && y < -3.13) {
      const tail = ramp(-y,3.13,3.34) * (1-ramp(h,4.12,4.84))
      p.x += (.13-x)*.55*tail
      p.y += (-3.61-y)*.57*tail
    } else if (id === 'cow-spotted' && y > 4.42) {
      const muzzle = ramp(y,4.42,5.12)*(1-ramp(h,3.89,4.36))
      const chin = muzzle*(1-ramp(h,3.43,3.61))
      p.x *= 1+.44*muzzle-.15*chin
      p.y += .047*chin-.071*muzzle*ramp(Math.abs(x),.1,.3)
      p.z -= .053*chin*ramp(Math.abs(x),.09,.29)
      // Round the low centre ridge and turn the chin back under the lip.
      p.z -= .52*muzzle*Math.max(0,3.49-h)
      p.y -= .065*chin*ramp(y,5.02,5.32)
    } else if (id === 'pig' && y > 4.53) {
      const snout = ramp(y,4.53,5.04)*ramp(h,1.65,1.95)*(1-ramp(h,2.52,2.94))
      const chin = ramp(y,4.53,4.77)*ramp(h,1.65,1.95)*(1-ramp(h,2.04,2.23))
      p.x *= 1+.045*snout-.095*chin
      p.z += (p.z+2.35)*.24*snout-.046*chin*ramp(Math.abs(x),.14,.44)
      p.y += .051*chin-.048*snout*ramp(Math.abs(x),.15,.37)
      const root = snout*(1-ramp(y,4.79,5.17))*ramp(h,2.01,2.22)
      p.x *= 1+.32*root
      p.z += (p.z+2.35)*.19*root
      p.y += .066*snout*ramp(Math.abs(x),.19,.36)
    }
    // Break up straight stripe and patch borders in the tangent direction
    // along the flanks, away from joints, tail and facial probes.
    if ((id === 'cow-spotted' || id === 'zebra') && Math.abs(y) < 2.8) {
      const flank = ramp(h,2.2,3) * (1-ramp(Math.abs(y),2.1,2.8))
      p.y += flank * (.062*Math.sin(h*4 + y*2 + x) + .032*Math.sin(7*y-5*h))
      p.z += flank * .036*Math.sin(x*5 + y*6)
    }
  }
}

// Small meshes join an existing coat draw and get the same automatic
// weights as the surrounding geometry. This keeps toe pads on the foot.
function accents(T, id, dark, add, material) {
  if (id === 'llama' && material === 'Brown') {
    // A short, woolly brush hangs clear of the hocks.
    const path = new T.CatmullRomCurve3([[0,-1.62,-3.39],[0,-1.97,-3.34],[.02,-2.14,-3.03],[.04,-2.12,-2.64]].map(p => new T.Vector3(...p)))
    const brush = new T.TubeGeometry(path,14,.18,12)
    const p = brush.attributes.position, v = new T.Vector3()
    for (let j = 0; j <= 14; j++) {
      const t = j/14, centre = path.getPointAt(t)
      for (let k = j*13; k < j*13+13; k++) {
        const width = (.74+.29*Math.sin(Math.PI*t))*(1-t**6)
        v.fromBufferAttribute(p,k).lerp(centre,1-width)
        p.setXYZ(k,v.x,v.y,v.z)
      }
    }
    brush.computeVertexNormals()
    add(brush,.9)
  }
  if (id === 'dog-pug' && !dark) {
    for (const s of [-1,1]) for (const front of [true,false]) {
      for (let toe = -1; toe <= 1; toe++) {
        const pad = new T.SphereGeometry(1,10,6)
        pad.scale(.054,.103,.057)
        pad.translate(s*((front ? .43 : .55) + toe*.082), (front ? 1.099 : -.566) - .025*Math.abs(toe), front ? -.068 : -.052)
        add(pad, .88 - .05*Math.abs(toe))
      }
    }
  }
  if (id === 'zebra' && dark) {
    // Taper individual locks over the narrowed tail, varying their ends
    // deterministically so the silhouette is stable between frames.
    for (let i = 0; i < 29; i++) {
      const a = i * 2.4, dx = Math.sin(a), dy = Math.cos(a)
      const path = new T.CatmullRomCurve3([
        new T.Vector3(.13+.09*dx,-3.61+.08*dy,-4.32),
        new T.Vector3(.13+.21*dx,-3.68+.21*dy,-3.48),
        new T.Vector3(.17+.235*dx,-3.7+.23*dy,-2.79),
        new T.Vector3(.16+.27*dx,-3.55+.25*dy,-2.05-.29*Math.sin(i*3.1))
      ])
      const lock = new T.TubeGeometry(path,8,.046,4)
      const p = lock.attributes.position, v = new T.Vector3()
      for (let j = 0; j <= 8; j++) {
        const center = path.getPointAt(j/8)
        for (let k = j*5; k < j*5+5; k++) {
          v.fromBufferAttribute(p,k).lerp(center,.98*(j/8)**3)
          p.setXYZ(k,v.x,v.y,v.z)
        }
      }
      add(lock,1+.32*Math.sin(i*4.1))
    }
  }
}

// Measure to the welded boundary. A nearby stripe on a different limb
// cannot bleed across a gap: walk connected neighbours from each seam,
// stopping when the distance exceeds the blend radius.
function markingDistance(T, points, faces, dark) {
  const edges = new Set(), seam = [], near = points.map(()=>new Set()), closest = new T.Vector3()
  const stride = points.length, key = (i,j) => Math.min(i,j)*stride + Math.max(i,j)
  for (const [a,b,c,m] of faces) {
    if (m.material.name === dark) edges.add(key(a,b)).add(key(b,c)).add(key(c,a))
    near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b)
  }
  function join(i,j) {
    if (edges.has(key(i,j)) && !points[i].equals(points[j])) seam.push([i,j])
  }
  for (const [a,b,c,m] of faces) if (m.material.name === 'White') { join(a,b); join(b,c); join(c,a) }
  if (!seam.length) return
  const distance = new Float32Array(points.length).fill(.2), visited = new Uint32Array(points.length)
  const line = new T.Line3(), queue = []
  let mark = 0
  for (const [a,b] of seam) {
    line.set(points[a],points[b]); mark++
    queue.length = 0; queue.push(a,b); visited[a] = visited[b] = mark
    while (queue.length) {
      const i = queue.pop(), p = points[i]
      const d = line.closestPointToPoint(p,true,closest).distanceToSquared(p)
      if (d>=.04) continue
      distance[i] = Math.min(distance[i],Math.sqrt(d))
      for (const j of near[i]) if (visited[j]!==mark) { visited[j]=mark; queue.push(j) }
    }
  }
  // An edge crossing a narrow stripe can have both ends on a seam. Give it
  // a shared interior sample so no line cuts diagonally across the stripe.
  // The actual boundary edges must remain untouched, including at the cuff.
  const boundary = new Set(seam.map(([a,b])=>key(a,b))), splits = new Map()
  const field = Array.from(distance)
  function midpoint(a,b) {
    if (Math.max(distance[a],distance[b])>.0001 || boundary.has(key(a,b))) return -1
    if (splits.has(key(a,b))) return splits.get(key(a,b))
    const p = points[a].clone().lerp(points[b],.5)
    const j = points.push(p)-1
    splits.set(key(a,b),j);field.push(Math.min(.2,p.distanceTo(points[a])))
    return j
  }
  for (const [a,b,c,m] of faces.splice(0)) {
    const poly = [a,midpoint(a,b),b,midpoint(b,c),c,midpoint(c,a)].filter(i=>i>=0)
    if (poly.length===3) {
      faces.push([a,b,c,m]); continue
    }
    const j = points.push(points[a].clone().add(points[b]).add(points[c]).multiplyScalar(1/3))-1
    field.push(Math.max(...poly.map(i=>field[i]))*.72)
    for (let i=0;i<poly.length;i++) faces.push([poly[i],poly[(i+1)%poly.length],j,m])
  }
  return field
}

// Refine in a common topology, keeping each triangle's material. The GLBs
// split coincident vertices at every facet and coat marking. Smoothing each
// primitive separately would open cracks along stripes and socks.
export function refineCoat(T, meshes, stride, id) {
  const points = [], ids = new Map(), faces = []
  for (const mesh of meshes) {
    const g = mesh.geometry, p = g.attributes.position
    const map = Array.from({ length: p.count }, (_, i) => {
      const v = new T.Vector3().fromBufferAttribute(p, i)
      const key = v.toArray().map(x => Math.round(x * 1e5)).join(',')
      if (!ids.has(key)) ids.set(key, points.push(v) - 1)
      return ids.get(key)
    })
    const at = i => map[g.index ? g.index.getX(i) : i]
    for (let i = 0; i < (g.index?.count ?? p.count); i += 3) faces.push([at(i), at(i+1), at(i+2), mesh])
  }
  const normals = () => {
    const sums = points.map(() => new T.Vector3())
    for (const [a,b,c] of faces) {
      const n = new T.Triangle(points[a], points[b], points[c]).getNormal(new T.Vector3())
      sums[a].add(n); sums[b].add(n); sums[c].add(n)
    }
    return sums.map(n => n.normalize())
  }
  // Soften the original corners too. Limit displacement to the local edge
  // scale, especially at the folded ear margins. Leave the feet untouched.
  const neighbours = points.map(() => new Set())
  for (const [a,b,c] of faces) {
    neighbours[a].add(b).add(c); neighbours[b].add(c).add(a); neighbours[c].add(a).add(b)
  }
  const offsets = points.map((p,i) => {
    const delta = new T.Vector3(), near = neighbours[i]
    if (-p.z <= .1 * stride || near.size < 3) return delta
    let limit = .024 * stride
    for (const j of near) {
      delta.add(points[j])
      limit = Math.min(limit, .22 * p.distanceTo(points[j]))
    }
    return delta.divideScalar(near.size).sub(p).multiplyScalar(.27).clampLength(0,limit)
  })
  points.forEach((v,i) => v.add(offsets[i]))
  // Split long edges only. Project their midpoints partway towards both
  // tangent planes; limit bulging across thin ears and keep soles flat.
  for (const threshold of [.077, .058]) {
    const n = normals(), edges = new Map(), count = points.length
    function split(a, b) {
      const key = Math.min(a,b) * count + Math.max(a,b)
      if (edges.has(key)) return edges.get(key)
      const d = points[b].clone().sub(points[a]), length = d.length()
      // Retain a row between the toe corners to carry the rounded profile.
      const sole = Math.max(-points[a].z,-points[b].z) < .16
      // Sample the central cleft and both lobes, including the upper wall
      // that crosses from hoof to leg. Add no rings to the rest of the leg.
      const cloven = id==='sheep' && Math.max(-points[a].z,-points[b].z)<.23
      if (length < threshold * stride * (cloven ? .29 : sole ? .5 : 1)) return -1
      const m = points[a].clone().lerp(points[b], .5)
      if (-m.z > stride * .09) {
        const push = n[b].clone().multiplyScalar(d.dot(n[b])).addScaledVector(n[a], -d.dot(n[a]))
        m.add(push.multiplyScalar(.095).clampLength(0, Math.min(.09 * length, .027 * stride)))
      }
      edges.set(key, points.length)
      return points.push(m) - 1
    }
    for (const [a,b,c,m] of faces.splice(0)) {
      const ab = split(a,b), bc = split(b,c), ca = split(c,a)
      if (ab >= 0 && bc >= 0 && ca >= 0) {
        faces.push([a,ab,ca,m], [b,bc,ab,m], [c,ca,bc,m], [ab,bc,ca,m])
      } else if (ab < 0 && bc < 0 && ca < 0) faces.push([a,b,c,m])
      else {
        // Rotate to start with a split edge and end with an unsplit edge.
        const [i,j,k,x,y] = ab >= 0 && ca < 0 ? [a,b,c,ab,bc] : bc >= 0 && ab < 0 ? [b,c,a,bc,ca] : [c,a,b,ca,ab]
        faces.push([i,x,k,m])
        if (y < 0) faces.push([x,j,k,m])
        else faces.push([x,j,y,m], [x,y,k,m])
      }
    }
  }
  // Relax broad planar edges in the surface-normal direction without pulling
  // stripes sideways or rounding away small ear folds and contact points.
  const baseNormals = normals(), sum = points.map(() => new T.Vector3()), valence = new Uint16Array(points.length)
  for (const [a,b,c] of faces) {
    sum[a].add(points[b]).add(points[c]); valence[a] += 2
    sum[b].add(points[c]).add(points[a]); valence[b] += 2
    sum[c].add(points[a]).add(points[b]); valence[c] += 2
  }
  points.forEach((v,i) => {
    if (-v.z <= stride*.18 || !valence[i]) return
    const change = sum[i].divideScalar(valence[i]).sub(v).dot(baseNormals[i])
    v.addScaledVector(baseNormals[i],T.MathUtils.clamp(change*.57,-stride*.012,stride*.012))
  })
  contour(T, points, id)
  const border = borders[id], distance = border && markingDistance(T,points,faces,border[0])
  const n = normals()
  const tint = new T.Color(), shadeAt = breeds[id].default
  for (const mesh of meshes) {
    const local = new Map(), vertices = [], vectors = [], index = [], shades = []
    const dark = mesh.material.color.r < .1
    for (const [a,b,c,m] of faces) if (m === mesh) for (const j of [a,b,c]) {
      if (!local.has(j)) {
        local.set(j, local.size)
        vertices.push(...points[j].toArray()); vectors.push(...n[j].toArray())
        const {x,y,z} = points[j]
        const shade = 1 + .071*Math.sin(8*x+4*y)*Math.sin(7*z-y) + .047*Math.sin(14*y+13*z+5*x)
        if (id === 'dog-pug' && !dark) {
          const saddle = T.MathUtils.smoothstep(-z,1.12,2.26)*(1-T.MathUtils.smoothstep(y,.21,1.42))
          const bib = Math.exp(-4*(y-.88)**2 - 7*x*x - 3*(-z-1.18)**2)
          tint.setRGB(shade*(1-.18*saddle+.14*bib),shade*(.96-.29*saddle+.23*bib),shade*(.89-.32*saddle+.37*bib))
        } else tint.setRGB(shade,shade,shade)
        shadeAt(x,y,-z,tint)
        shades.push(tint.r,tint.g,tint.b)
      }
      index.push(local.get(j))
    }
    accents(T,id,dark,(part,shade) => {
      const offset = vertices.length/3
      vertices.push(...part.attributes.position.array)
      vectors.push(...part.attributes.normal.array)
      for (let j = 0; j < part.attributes.position.count; j++) shades.push(shade,shade,shade)
      for (const j of part.index.array) index.push(j+offset)
    },mesh.material.name)
    const g = mesh.geometry
    g.setAttribute('color', new T.Float32BufferAttribute(shades,3))
    mesh.material.vertexColors = true
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(vectors, 3))
    g.setIndex(index)
    if (distance && [border[0],'White'].includes(mesh.material.name)) {
      const sign = mesh.material.name === 'White' ? 1 : -1
      const field = new Float32Array(vertices.length/3).fill(sign*.2)
      for (const [i,j] of local) field[j] = sign*distance[i]
      g.setAttribute('markingEdge',new T.BufferAttribute(field,1))
    }
    g.computeBoundingSphere(); g.computeBoundingBox()
  }
}
