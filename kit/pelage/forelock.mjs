// Both horse coats share a cut. The donkey's brush stands further off the
// skull. Dimensions are in bind space: lower hairline Y/Z, upper lip Z cutoff.
const horse = { y:4.36, z:2.917, lip:2.93, width:.1563 }
const donkey = { y:3.335, z:2.449, lip:2.51, width:.1338 }

// Roll the square overhang towards the forehead. Only the three free corners
// and their incident edge midpoints move. In particular the entire shared
// hair/forehead border keeps its positions, weights, colours and normals.
function roll(T, g, fit) {
  const {position, normal} = g.attributes, index = g.index.array
  const sites = new Map(), rim = new Set(), crown = new Set(), faces = []
  function vertex(i) {
    const p = new T.Vector3().fromBufferAttribute(position,i)
    const key = `${p.x},${p.y},${p.z}`
    if (!sites.has(key)) sites.set(key,{ p, q:p.clone(), n:new T.Vector3(), copies:new Set(), i })
    const v = sites.get(key)
    v.copies.add(i)
    return v
  }
  const free = i => position.getZ(i)>fit.lip && position.getY(i)>fit.y && Math.abs(position.getX(i))<.17
  // refineSkin stores each original triangle as four consecutive children.
  for (let k=0;k<index.length;k+=12) {
    if (!free(index[k]) && !free(index[k+3]) && !free(index[k+6])) continue
    if (index[k+1]!==index[k+9] || index[k+4]!==index[k+10] || index[k+7]!==index[k+11]) return
    const a = vertex(index[k]), b = vertex(index[k+3]), c = vertex(index[k+6])
    const ab = vertex(index[k+9]), bc = vertex(index[k+10]), ca = vertex(index[k+11])
    for (const v of [a,b,c]) if (free(v.i)) {
      const {x,y,z} = v.p, edge = Math.abs(x)/fit.width
      v.q.set(.84*x+.009*(1-edge), y-(fit===horse ? .054+.004*edge : .072+.027*edge),
        z-(fit===horse ? .009+.018*edge : .05+.021*edge))
      rim.add(v)
    }
    for (const [u,v,m] of [[a,b,ab],[b,c,bc],[c,a,ca]]) {
      if (!free(u.i) && !free(v.i)) continue
      // Retain a little of the original rounding in the much thinner lip.
      const bulge = m.p.clone().sub(u.p.clone().lerp(v.p,.5))
      m.q.lerpVectors(u.q,v.q,.5).addScaledVector(bulge,.32)
      if (free(u.i) && free(v.i)) rim.add(m)
      // The five midpoints leading up to the poll form a second rail.
      else if (Math.max(u.p.y,v.p.y)>fit.y+.16) crown.add(m)
    }
    faces.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca])
  }
  if (rim.size!==5 || crown.size!==5) return
  const cross = (a,b,c) => b.clone().sub(a).cross(c.clone().sub(a))
  // Ease back the whole patch together if rounding would fold a triangle.
  // Check in Float32, then average the normals across exporter splits.
  const original = faces.map(([a,b,c])=>cross(a.p,b.p,c.p))
  for (let pass=0;;pass++) {
    for (const {q} of sites.values()) q.set(Math.fround(q.x),Math.fround(q.y),Math.fround(q.z))
    if (faces.every(([a,b,c],i)=>cross(a.q,b.q,c.q).dot(original[i])>0)) break
    if (pass===3) return
    for (const {p,q} of sites.values()) q.lerp(p,.2)
  }
  for (const [a,b,c] of faces) {
    const n = cross(a.q,b.q,c.q)
    a.n.add(n); b.n.add(n); c.n.add(n)
  }
  for (const {p,q,n,copies} of sites.values()) if (!p.equals(q)) {
    n.normalize()
    for (const i of copies) {
      position.setXYZ(i,q.x,q.y,q.z)
      normal.setXYZ(i,n.x,n.y,n.z)
    }
  }
  const across = rail => [...rail].sort((a,b)=>a.q.x-b.q.x)
  return {rim:across(rim), crown:across(crown)}
}

// Sample the two real triangles between each pair of rails. The diagonal
// runs from the outer rim towards the centre of the crown on both halves.
function anchor(T, attrs, rails, span, f, back) {
  const {rim,crown} = rails, {normal,skinIndex,skinWeight,color} = attrs
  const right = span>=2, i = right ? span+1 : span, j = right ? span : span+1
  const inward = right ? 1-f : f, diagonal = Math.min(inward,back)
  const corners = [[rim[i],1-Math.max(inward,back)], [crown[j],diagonal],
    [rim[j],inward-diagonal], [crown[i],back-diagonal]]
  const p = new T.Vector3(), n = new T.Vector3(), temp = new T.Vector3()
  const tint = new Array(color.itemSize).fill(0), bones = new Map()
  for (const [v,r] of corners) if (r>0) {
    p.addScaledVector(v.q,r)
    n.addScaledVector(temp.fromBufferAttribute(normal,v.i),r)
    for (let k=0;k<tint.length;k++) tint[k] += color.getComponent(v.i,k)*r
    for (let k=0;k<4;k++) {
      const joint = skinIndex.getComponent(v.i,k), w = skinWeight.getComponent(v.i,k)*r
      if (w>0) bones.set(joint,(bones.get(joint) ?? 0)+w)
    }
  }
  const skin = [...bones].sort((a,b)=>b[1]-a[1]).slice(0,4)
  const sum = skin.reduce((total,joint)=>total+joint[1],0)
  for (const joint of skin) joint[1] /= sum
  return {p,n:n.normalize(),tint,skin}
}

// The buried and emerging rows track the cap. From the rim down each lock
// keeps one bone palette, so ear motion can't stretch the dangling ends.
function fringe(T, g, fit, rails) {
  const short = fit===donkey, count = short ? 17 : 23
  const {position, color} = g.attributes
  const out = {}, indices = Array.from(g.index.array)
  for (const [key,a] of Object.entries(g.attributes)) {
    const array = new a.array.constructor((position.count+11*count)*a.itemSize)
    array.set(a.array)
    out[key] = new T.BufferAttribute(array,a.itemSize,a.normalized)
  }
  let next = position.count
  for (let j=0;j<count;j++) {
    const u = (j+.5)/count, side = 2*u-1, span = Math.floor(u*4), f = u*4-span
    const edge = anchor(T,g.attributes,rails,span,f,0), root = edge.p
    // Break the tips into loose bunches. The longer horse fringe falls to
    // one side, with the shortest locks above the outer ends of the brows.
    const tuft = Math.sin(14*u+.5), jitter = Math.sin(2.4*j+1)
    const drop = (short ? .128 : .204)*(1-.46*side*side+.12*tuft+.09*jitter)
    const sweep = (short ? .011 : .041)*(1-side*side)+.013*tuft+.007*jitter
    const reach = fit.z+(fit.y-root.y+drop)*(short ? 1.04 : .75)+.026-root.z
    const arch = .011+.004*Math.cos(4*j), width = .014+.003*jitter
    const depth = .79+.14*Math.sin(3.8*j)+.065*tuft
    const lift = .014+.003*jitter+.003*tuft
    for (let row=-2;row<=3;row++) {
      // Stagger the emergence, then clear the rolled rim before curving down.
      const back = row===-2 ? depth : row===-1 ? depth*(.42+.09*jitter) : 0
      const {p,n:base,tint,skin} = back ? anchor(T,g.attributes,rails,span,f,back) : edge
      const t = Math.max(0,row/3), bend = 4*t*(1-t)
      const w = width*(row===-2 ? .42 : row===-1 ? .86 : 1-t*t)
      const x = p.x+sweep*t+.009*tuft*bend
      // Sink the start mostly backward, keeping even the short outer locks
      // descending. Offset the bend along the slope so it won't form a crease.
      const shift = .006*Math.cos(2.1*j)*(1-t)
      const y = p.y-drop*t+(row===-2 ? -.006 : row===-1 ? lift*.34 : .004*(1-t)+shift)
      const z = p.z+reach*t+arch*bend+(row===-2 ? -.009 : row===-1 ? lift*.65 : lift*(1-t)-shift)
      const blend = row===-2 ? 0 : row===-1 ? .22 : Math.min(1,.58+t)
      const start = next
      for (let s=row===3 ? 0 : -1;s<=1;s+=2) {
        const i = next++, slope = (reach-lift+4*arch*(1-2*t))/(drop+.004)
        const n = new T.Vector3(.26*side+.18*s,slope,1).normalize().lerp(base,1-blend).normalize()
        out.position.setXYZ(i,x+s*w,y,z)
        out.normal.setXYZ(i,n.x,n.y,n.z)
        for (let k=0;k<4;k++) {
          out.skinIndex.setComponent(i,k,skin[k]?.[0] ?? 0)
          out.skinWeight.setComponent(i,k,skin[k]?.[1] ?? 0)
        }
        for (let k=0;k<color.itemSize;k++) {
          const shade = k===3 ? 1 : 1+blend*(.115*jitter-.045+.075*t)
          out.color.setComponent(i,k,tint[k]*shade)
        }
      }
      if (row>-2) indices.push(start-2,start,start-1)
      if (row>-2 && row<3) indices.push(start-1,start,start+1)
    }
  }
  for (const [name,attr] of Object.entries(out)) g.setAttribute(name,attr)
  g.setIndex(indices)
  g.computeBoundingSphere(); g.computeBoundingBox()
}

/** Run after refineHerd and preserveWinding, before groom seeds finer hairs. */
export function forelock(T, scene, asset) {
  const {id} = asset
  if (id!=='horse' && id!=='horse-white' && id!=='donkey') return
  const fit = id==='donkey' ? donkey : horse
  scene.traverse(m => {
    if (!m.isSkinnedMesh || m.material?.name!=='Hair') return
    const g = m.geometry, attrs = g.attributes
    if (!g.index || g.index.count%12 || g.groups.length || Object.keys(g.morphAttributes).length) return
    if (Object.keys(attrs).length!==5 || !attrs.position || !attrs.normal || !attrs.color || !attrs.skinWeight || !attrs.skinIndex) return
    const rails = roll(T,g,fit)
    if (rails) fringe(T,g,fit,rails)
  })
}
