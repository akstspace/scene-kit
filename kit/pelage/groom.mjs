import { surfaceOf } from '../surface.mjs'
import { cheekRuff } from './features.mjs'

const cuts = {
  'dog-husky': [.021, 16500], fox: [.015, 14100], wolf: [.021, 15400], dog: [.01, 8200],
  sheep: [.007, 11500], alpaca: [.012, 10800], llama: [.012, 11600],
  horse: [.052, 3600], 'horse-white': [.052, 3600], donkey: [.029, 2600],
}
const smooth = (v, a, b) => { const t = Math.min(1,Math.max(0,(v-a)/(b-a))); return t*t*(3-2*t) }

/** Lay tapered locks on the actual triangulated surface. Bake them into the
 * same primitive so that dyes, rain, animation and shadows stay in register.
 * One palette per lock: a tip never stretches towards an adjacent bone. */
export function groom(T, scene, asset, metres) {
  const {id} = asset, cut = cuts[id]
  if (!cut || !(metres>0)) return
  const sideways = id === 'sheep' || id === 'llama', equine = id.startsWith('horse') || id === 'donkey'
  const [length, count] = cut, patches = []
  const [a,b,c,p,n,d,w,temp] = Array.from({length:8},()=>new T.Vector3())
  let total = 0, seed = 12631
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  scene.traverse(m => {
    if (!m.isSkinnedMesh || !m.geometry.index || m.geometry.morphAttributes.position || m.geometry.groups.length) return
    const family = surfaceOf(asset,m.material.name,m.name)
    if (equine ? m.material.name !== 'Hair' : family !== 'hair' && family !== 'fleece') return
    const g = m.geometry, {position,normal,skinIndex,skinWeight,color} = g.attributes
    if (!position || !normal || !skinIndex || !skinWeight || !color) return
    const areas = new Float32Array(g.index.count / 3), wool = family === 'fleece'
    const indices = g.index.array
    for (let t=0; t<areas.length; t++) {
      a.fromBufferAttribute(position,indices[3*t]); b.fromBufferAttribute(position,indices[3*t+1]); c.fromBufferAttribute(position,indices[3*t+2])
      p.copy(a).add(b).add(c).multiplyScalar(1/3)
      const h = (sideways ? -p.z : p.y)*metres/asset.tall, z = sideways ? p.y : p.z
      if (h < .18 || (sideways && !wool) || (wool && h > (id==='sheep' ? .86 : .74) && z>1.24)) continue
      const area = b.sub(a).cross(c.sub(a)).length()
      const brush = !wool && z < (id === 'dog-husky' ? -1.08 : -1.4)
      areas[t] = area * (brush ? 2.45 : 1+6*cheekRuff(id,p.x,p.y,p.z))
      total += areas[t]
    }
    patches.push({g,areas,indices,wool,material:m.material})
  })
  if (!total) return
  for (const {g,areas,indices,wool,material} of patches) {
    const {position,normal,skinIndex,skinWeight} = g.attributes, roots = []
    for (let t=0;t<areas.length;t++) {
      const hits = Math.floor(areas[t]*count/total + random())
      for (let j=0;j<hits;j++) roots.push(3*t)
    }
    if (!roots.length) continue
    const start = position.count, size = start + roots.length*3, out = {}
    const lock = new Uint8Array(size)
    lock.fill(1,start)
    material.defines = { ...material.defines, KIT_GROOMED:1 }
    const list = size > 65535 ? new Uint32Array(indices.length+size-start) : new Uint16Array(indices.length+size-start)
    list.set(indices)
    for (const [key,attr] of Object.entries(g.attributes)) {
      const array = new attr.array.constructor(size*attr.itemSize)
      array.set(attr.array)
      out[key] = new T.BufferAttribute(array,attr.itemSize,attr.normalized)
    }
    let vertex = start
    for (const offset of roots) {
      const ijk = [indices[offset],indices[offset+1],indices[offset+2]]
      const r = Math.sqrt(random()), v = random(), bary = [1-r,r*(1-v),r*v]
      p.setScalar(0); n.setScalar(0)
      const bones = new Map()
      for (let i=0;i<3;i++) {
        const j = ijk[i]
        p.addScaledVector(temp.fromBufferAttribute(position,j),bary[i])
        n.addScaledVector(temp.fromBufferAttribute(normal,j),bary[i])
        for (let k=0;k<4;k++) {
          const index = skinIndex.getComponent(j,k), weight = skinWeight.getComponent(j,k)*bary[i]
          if (weight>0) bones.set(index,(bones.get(index) ?? 0)+weight)
        }
      }
      const skin = [...bones].sort((a,b)=>b[1]-a[1]).slice(0,4)
      const sum = skin.reduce((s,j)=>s+j[1],0) || 1
      n.normalize()
      const h = (sideways ? -p.z : p.y)*metres/asset.tall, z = sideways ? p.y : p.z
      const husky = id === 'dog-husky', tail = !wool && z < (husky ? -1.08 : -1.4) && h>.45
      const face = smooth(z,1.3,1.9) * smooth(h,.54,.73), body = smooth(h,.2,.52)
      const ruff = smooth(z,.7,1.4) * (1-face) * body
      const cheek = cheekRuff(id,p.x,p.y,p.z)
      // Short fur lies against the throat. Keep the denser roots over the
      // transition from the cheek to the neck, but turn the tips down into it.
      const bib = id==='wolf' ? cheek*(1-smooth(Math.abs(p.x),.12,.28)) : 0
      // Align short hairs on both sides of the wolf's throat fold. At the
      // thin edge the two faces otherwise send strands in opposite directions.
      if (bib) n.lerp(temp.set(1.7*p.x,-.54,.84).normalize(),.85*bib).normalize()
      const amount = equine ? 1 : wool ? .96 : tail ? 1.27 :
        ((.19+.68*body+.48*ruff)*(1-.88*face)+.41*cheek)*(1-.54*bib)
      const len = length/metres*amount*(.54+.62*random())
      const wide = length/metres*(.03+.048*random())*(wool ? 1.34 : tail ? .98 : .69)*Math.min(1,amount+.28)*(1-.35*cheek)
      const drop = equine ? -1 : tail && husky ? .97 : -.86+.48*body-.42*cheek-.68*bib
      const sweep = equine ? (z>2.42 ? .56 : -.16) : tail && husky ? -.2 : -body+.52*bib
      d.set((random()*.6-.3)*(1-.7*cheek)+cheek*.12*Math.sign(p.x),drop+random()*.4-.2,sweep+random()*.3-.15)
      if (sideways) d.set(d.x,d.z,-d.y)
      d.addScaledVector(n,-n.dot(d)).normalize()
      w.crossVectors(d,n).normalize().addScaledVector(n,random()-.5).multiplyScalar(wide)
      const lift = equine && z>2.42 ? .1+.1*random() : ((wool ? .41 : tail ? .3 : .19) + .18*random())*(1-.5*cheek)
      a.copy(p).addScaledVector(n,-len*.081).sub(w)
      b.copy(p).addScaledVector(n,-len*.081).add(w)
      c.copy(p).addScaledVector(n,len*lift).addScaledVector(d,len)
      const tint = .81 + .33*random()
      for (const point of [a,b,c]) {
        const i = vertex++
        list[indices.length + i-start] = i
        out.position.setXYZ(i,point.x,point.y,point.z)
        out.normal.setXYZ(i,n.x,n.y,n.z)
        for (let k=0;k<4;k++) {
          out.skinIndex.setComponent(i,k,skin[k]?.[0] ?? 0)
          out.skinWeight.setComponent(i,k,(skin[k]?.[1] ?? 0)/sum)
        }
        for (const [key,attr] of Object.entries(out)) {
          if (key==='position'||key==='normal'||key==='skinIndex'||key==='skinWeight') continue
          for (let k=0;k<attr.itemSize;k++) {
            let value = 0
            for (let j=0;j<3;j++) value += g.attributes[key].getComponent(ijk[j],k)*bary[j]
            if (key==='color' && k<3) value *= tint*(point===c ? 1.08-.14*cheek : .9-.16*cheek)
            attr.setComponent(i,k,value)
          }
        }
      }
    }
    for (const [key,attr] of Object.entries(out)) g.setAttribute(key,attr)
    g.setAttribute('guardLock',new T.BufferAttribute(lock,1))
    g.setIndex(new T.BufferAttribute(list,1))
    g.computeBoundingSphere(); g.computeBoundingBox()
  }
}
