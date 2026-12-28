// Measurements in bind space. Height of the lip seam immediately under the
// nose, forward coordinate there, reach back to the cheek, rise at the corner.
const mouth = {
  dog:[2.41,2.404,.4,.01], 'dog-husky':[2.402,2.326,.371,.008],
  wolf:[1.934,2.46,.394,.007], fox:[1.838,2.62,.37,.036],
  horse:[3.476,3.36,.222,.123], 'horse-white':[3.476,3.36,.222,.123],
  donkey:[2.556,2.939,.22,.11], cow:[2.958,5.04,.302,.058], bull:[2.958,5.04,.302,.058],
  deer:[3.559,2.712,.253,.022], stag:[3.382,2.955,.26,.026], alpaca:[4.472,2.54,.224,.057],
}
// Centre of each paw across the leading edge and its foremost point. Feet
// are mirror pairs; their local origins differ between the front and back.
const paws = {
  dog:[.307,1.475,.393,-.715], 'dog-husky':[.286,1.472,.362,-.688],
  wolf:[.297,1.382,.339,-.709], fox:[.324,1.346,.334,-.718],
}

// Round the low-poly wedges beside the jaw, then grow locks over their tips.
export function cheekRuff(id,x,y,z) {
  if (id!=='fox' && id!=='wolf') return 0
  const wolf = id==='wolf', u = (Math.abs(x)-(wolf ? .404 : .374))/.144
  const v = (y-1.947)/(wolf ? .285 : .163), w = (z-(wolf ? 1.736 : 1.821))/.211
  const bib = wolf ? 1-(x*x/.052 + (y-1.617)**2/.024 + (z-1.716)**2/.046) : 0
  return Math.max(0,bib,1-.56*(u*u+v*v+w*w))
}

/** Fair the outer corners of the muzzle and digits together, even across
 * separate colour primitives. Keep the sole, ankles and skeleton fixed. */
export function roundFeatures(T,scene,id) {
  const fit = mouth[id]
  if (!fit) return
  const sites = new Map(), geometries = new Set(), smooth = T.MathUtils.smoothstep
  scene.traverse(m => {
    if (!m.isSkinnedMesh || !m.skeleton || !m.geometry.index || geometries.has(m.geometry)) return
    const g = m.geometry, {position:p} = g.attributes, index = g.index.array
    const points = []
    for (let i=0;i<p.count;i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const paw = paws[id] && y < .33 && y > .018
      const tuft = cheekRuff(id,x,y,z)
      if (!paw && !tuft && (z < fit[1]-fit[2]-.1 || Math.abs(y-fit[0]) > .31)) continue
      const key = `${x},${y},${z}`
      if (!sites.has(key)) {
        const influence = paw ? smooth(y,.018,.052)*(1-smooth(y,.155,.33))
          : smooth(z,fit[1]-fit[2]-.1,fit[1]-.06)*(1-smooth(Math.abs(y-fit[0]),.21,.31))
        sites.set(key,{point:new T.Vector3(x,y,z),influence:Math.max(tuft,influence),copies:[],ring:new Map(),paw,tuft})
      }
      const site = points[i] = sites.get(key)
      site.copies.push([p,i]); geometries.add(g)
    }
    for (let i=0;i<index.length;i+=3) for (let j=0;j<3;j++) {
      const site = points[index[i+j]]
      if (!site) continue
      for (let k=1;k<=2;k++) {
        const other = index[i+(j+k)%3], v = new T.Vector3().fromBufferAttribute(p,other)
        site.ring.set(`${v.x},${v.y},${v.z}`,v)
      }
    }
  })
  const delta = new T.Vector3(), edge = new T.Vector3()
  for (const {point,influence,copies,ring,paw,tuft} of sites.values()) {
    if (ring.size<3) continue
    // Inverse edge lengths keep a single long shin triangle from pulling
    // a small pad up. Cap travel by the shortest edge of the local fan.
    let sum = 0, shortest = Infinity
    delta.setScalar(0)
    for (const v of ring.values()) {
      edge.subVectors(v,point)
      const length = edge.length()
      if (length<1e-6) continue
      delta.addScaledVector(edge,1/length); sum+=1/length
      shortest = Math.min(shortest,length)
    }
    if (!sum) continue
    delta.multiplyScalar((tuft ? .84 : .62)/sum).clampLength(0,Math.min(tuft ? .053 : paw ? .019 : .027,shortest*(tuft ? .51 : .29)))
    point.addScaledVector(delta,influence)
    if (paw) {
      // Round the instep above the planted pad. Preserve the contact hull
      // and the reach of the leading toe used by the walking controller.
      const foot = paws[id], front = point.z>0, centre = foot[front ? 0 : 2]
      const reach = foot[front ? 1 : 3], toe = smooth(point.z,reach-.35,reach-.06)
      const side = Math.abs(point.x)-centre
      point.x += Math.sign(point.x)*side*(.095+.085*toe)*influence
      point.y += .014*toe*influence*(1-smooth(Math.abs(side),.055,.16))
    }
    if (tuft) {
      // Fold the pointed tips back into the cheek and soften the underside
      // of the wolf's bib. Coincident copies receive exactly the same edit.
      // The wolf has two thin overlapping locks high on the cheek. Keep
      // their upper attachment; reshape only the tuft underneath them.
      const tip = smooth(Math.abs(point.x),.29,id==='fox' ? .4 : .46)*tuft
        * (id==='wolf' ? 1-smooth(point.y,1.81,1.93) : 1)
      point.x *= 1-.092*tip
      point.z += .044*tip
      if (id==='fox') {
        // Pull the rear point into the neighbouring pale fur. Limit the
        // fold to the free edge so the cheek keeps its width at the eye.
        const rear = tip*(1-smooth(point.z,1.767,1.915))
        point.x *= 1-.076*rear
        point.z += .057*rear
      }
    }
    for (const [p,i] of copies) p.setXYZ(i,point.x,point.y,point.z)
  }
  for (const g of geometries) {
    g.attributes.position.needsUpdate = true
    g.computeBoundingBox(); g.computeBoundingSphere()
  }
}

/** Round the nose pad after subdivision, including the extra samples
 * along each edge. Apply one transform to the leather and fur alike. */
export function shapePads(T,scene,id,nares) {
  if (!paws[id]) return
  const [,y,z,r] = nares, smooth = T.MathUtils.smoothstep
  const centre = z-3.13*r, wide = id==='dog' ? 4.12 : 3.78
  scene.traverse(m=>{
    if (!m.isSkinnedMesh || !m.skeleton) return
    const g=m.geometry, {position:p,normal:n}=g.attributes
    const axis=new T.Vector3(), normal=new T.Vector3()
    let updated=false
    for(let i=0;i<p.count;i++) {
      if (p.getZ(i)<centre-r || Math.abs(p.getY(i)-y)>4.4*r) continue
      const u=p.getX(i)/(wide*r), v=(p.getY(i)-y)/(2.48*r), w=(p.getZ(i)-centre)/(3.08*r)
      const l=Math.hypot(u,v,w)
      if(l<.2) continue
      const weight=smooth(w,-.3,.51)*(1-smooth(l,1.08,1.42))
      if(!weight) continue
      const k=1+.8*weight*(1/l-1)
      p.setXYZ(i,p.getX(i)*k,y+(p.getY(i)-y)*k,centre+(p.getZ(i)-centre)*k)
      axis.set(u/wide,v/2.48,w/3.08).normalize()
      normal.fromBufferAttribute(n,i).lerp(axis,.81*weight).normalize()
      n.setXYZ(i,normal.x,normal.y,normal.z)
      updated=true
    }
    if(updated) {
      p.needsUpdate=n.needsUpdate=true
      g.computeBoundingSphere(); g.computeBoundingBox()
    }
  })
}

// A continuous chart across the jaw, muzzle and cheek. The dark slit curves
// up to the commissure, fades into the fur and terminates before the neck.
export function detailSkin(T,mat,id) {
  if (!mouth[id]) return
  const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => key+'|jaw-pads'
  mat.onBeforeCompile = function(shader,renderer) {
    compile.call(this,shader,renderer)
    shader.uniforms.uJawLine = {value:new T.Vector4(...mouth[id])}
    shader.uniforms.uPads = {value:new T.Vector4(...(paws[id] ?? [0,0,0,0]))}
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vJawRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvJawRest = position;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vJawRest; uniform vec4 uJawLine, uPads;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float jawRelief = 0.;
      {
        vec3 p = vec3(abs(vJawRest.x),vJawRest.yz);
        float aa = clamp(.45*length(fwidth(p)),.0005,.04);
        if (p.z > uJawLine.y-uJawLine.z && abs(p.y-uJawLine.x)<.22) {
          float t = clamp((uJawLine.y-p.z)/uJawLine.z,0.,1.);
          float dip = (t-.37)*5.5;
          float h = p.y-uJawLine.x-uJawLine.w*t*t+.014*sin(3.14159*t)+.007*exp(-dip*dip);
          float side = smoothstep(.015,.072,p.x);
          float visible = (1.-smoothstep(.69,1.,t))*mix(smoothstep(-.081,-.022,p.z-uJawLine.y),1.,side);
          float width = .009+.006*exp(-dip*dip);
          float slit = (1.-smoothstep(.002-aa,width+aa,abs(h)))*width/(width+.38*aa);
          float fold = exp(-abs(h)/.026);
          float chin = exp(-abs(h+.033)/.023);
          float furrow = (1.-smoothstep(.001,.008+aa,p.x))*smoothstep(.0,.012,h)*(1.-smoothstep(.052,.09,h));
          diffuseColor.rgb *= 1.+visible*(.13*chin-.51*fold-.48*furrow);
          float canid = step(.01,uPads.x);
          float corner = smoothstep(.5,.91,t)*canid;
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.008,.003,.002),(.88-.32*corner)*slit*visible);
          if (uPads.x>0.) {
            // Shade a shallow crease and the soft lip above it. Distances
            // here are measured on the rest mesh, before the head turns.
            float groove = exp(-h*h/.00043);
            float lip = exp(-(h-.032)*(h-.032)/.0011);
            jawRelief = visible*((.007+.005*corner)*groove-.004*lip);
            // Stagger the short rows of whisker follicles on the two pads.
            vec2 field = vec2((p.z+.32*p.x)*27.,(h+.022*t)*51.);
            field.x += .47*floor(field.y)+.11*sin(23.*field.y);
            float dots = 1.-smoothstep(.033,.21+aa*14.,length(fract(field)-.5));
            float padArea = side*smoothstep(.011,.041,h)*(1.-smoothstep(.069,.114,h))*(1.-smoothstep(.34,.69,t));
            diffuseColor.rgb *= 1.-.55*dots*padArea*(1.-smoothstep(.002,.011,aa));
          }
        }
        if (uPads.x>0. && p.y<.19) {
          vec2 foot = p.xz-(p.z>0. ? uPads.xy : uPads.zw);
          float toe = abs(foot.x+.08*foot.y);
          float split = min(toe,abs(toe-.072));
          float pad = smoothstep(-.16,-.024,foot.y)*(1.-smoothstep(.064,.173,p.y));
          diffuseColor.rgb *= 1.-pad*(.15+.62*(1.-smoothstep(.001-aa,.014+aa,split)));
          // The upper pad curves over each digit. Let its shallow valleys
          // catch grazing light and vanish together as they recede.
          float groove = exp(-split*split/.00024);
          jawRelief = .009*pad*groove*(1.-smoothstep(.009,.031,aa));
        }
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        // Express the rest-space gradient in the posed tangent frame. The
        // screen derivatives share the projected scale, including foreshortening.
        vec3 dx = dFdx(vJawRest), dy = dFdy(vJawRest);
        vec2 dh = vec2(dFdx(jawRelief),dFdy(jawRelief));
        vec3 tx = dFdx(-vViewPosition), ty = dFdy(-vViewPosition);
        float scale = sqrt((dot(tx,tx)+dot(ty,ty))/max(1.e-12,dot(dx,dx)+dot(dy,dy)));
        vec3 a = cross(ty,normal), b = cross(normal,tx);
        float det = dot(tx,a);
        vec3 slope = scale*(a*dh.x+b*dh.y);
        normal = normalize(normal + slope*det/max(1.e-24,det*det+3.4*dot(slope,slope)));
      }`)
  }
}
