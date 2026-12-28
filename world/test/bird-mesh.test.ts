import { Ray, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { animal, B } from '../src/meshes/animals'
import { COVER, Flesh } from '../src/meshes/animals/flesh'

it('keeps the feather chart continuous and advancing over a widening breast at both resolutions', () => {
  for (const q of [1,.3]) {
    const form = new Flesh(q)
    form.profile([[.02,.16,-.1,.12,-.1],[.03,.15,-.06,.08,-.105],[.05,.14,-.02,.05,-.094],[.06,.13,.02,.04,-.055]], {
      bone:B.body, paint:d=>{d.size=.005+.015*d.u*d.u},
    })
    const {position,lie,hide} = form.done().attributes
    const keel = []
    for (let i=0;i<position.count;i++) {
      // The tail cap is also on the centreline, aft of the last keel ring.
      if (Math.abs(position.getX(i))>1.e-6 || position.getY(i)>.121 || position.getZ(i)>-.05 || Math.abs(lie.getY(i))>1.e-6) continue
      keel.push([position.getY(i),lie.getX(i)/hide.getY(i)])
    }
    keel.sort((a,b)=>b[0]-a[0])
    expect(keel.length).toBe(q===1 ? 10 : 4)
    for (let i=1;i<keel.length;i++) expect(keel[i][1]).toBeGreaterThan(keel[i-1][1])
  }
})

const birds = ['pigeon', 'crow', 'sparrow', 'parakeet', 'gull', 'chicken', 'heron', 'swan', 'duck', 'cormorant', 'pelican'] as const

for (const id of birds) it(`${id}: both pupils clear the cheek and both meshes fit the flock budget`, () => {
  const { near, far, rig } = animal(id)
  for (const mesh of [near, far]) {
    const { position, hide, lie, bone } = mesh.attributes
    expect(position.count).toBeLessThan(mesh === near ? 3300 : 400)
    const bones = new Set<number>(), pupils: number[] = []
    for (let i = 0; i < position.count; i++) {
      bones.add(bone.getX(i))
      if (hide.getX(i) === COVER.eye && !lie.getX(i) && !lie.getY(i)) pupils.push(i)
    }
    expect(pupils).toHaveLength(2)
    expect(bones.has(B.tail)).toBe(true)
    if (rig.span > 0.01) for (const b of [B.armL, B.armR, B.handL, B.handR]) expect(bones.has(b)).toBe(true)

    // Trace inwards from each pupil. The cheek should lie just beneath the cornea.
    const indices = mesh.index!.array, a = new Vector3(), b = new Vector3(), c = new Vector3(), hit = new Vector3()
    for (const i of pupils) {
      expect(bone.getX(i)).toBe(B.head)
      const p = new Vector3().fromBufferAttribute(position, i), out = new Vector3(Math.sign(p.x), 0, 0)
      const ray = new Ray(p.clone().add(out), out.negate())
      let distance = Infinity
      for (let j = 0; j < indices.length; j += 3) {
        if (hide.getX(indices[j]) === COVER.eye) continue
        a.fromBufferAttribute(position, indices[j]); b.fromBufferAttribute(position, indices[j + 1]); c.fromBufferAttribute(position, indices[j + 2])
        if (ray.intersectTriangle(a, b, c, false, hit)) distance = Math.min(distance, hit.distanceTo(ray.origin) - 1)
      }
      expect(distance).toBeGreaterThan(0)
      expect(distance).toBeLessThan(hide.getY(i))
    }
  }
})
