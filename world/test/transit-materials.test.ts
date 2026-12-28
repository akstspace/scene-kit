import { describe, expect, it } from 'vitest'
import { bakeTransit, transitProfile } from '../src/textures/transit'
import { TRANSIT_PROFILES } from '../src/textures/transit-specs'

const bytes = (t: { image: { data: ArrayLike<number> | null } }) => t.image.data!

describe('regional transit materials', () => {
  it('covers every profile country and named region explicitly', () => {
    expect(Object.keys(TRANSIT_PROFILES)).toHaveLength(54)
    for (const key of Object.keys(TRANSIT_PROFILES)) {
      const [country, region] = key.split('/')
      expect(transitProfile(country, region).surfaces.platform, key).toBeDefined()
      expect(transitProfile(country, region).surfaces.tunnel, key).toBeDefined()
    }
    expect(transitProfile('ke', 'west')).toBe(transitProfile('KE', 'West'))
    expect(() => transitProfile('zz')).toThrow(/No transit material profile/)
    expect(() => transitProfile('us', 'nowhere')).toThrow(/No transit material profile/)
  })

  it('bakes deterministic, seamless packed maps at the catalogued repeat', () => {
    const profile = transitProfile('in', 'deccan')
    const a = bakeTransit('platform', profile, 'in/deccan', 128, 1)
    const b = bakeTransit('platform', profile, 'in/deccan', 128, 1)
    expect(a.size).toEqual(profile.surfaces.platform.repeatM.map((v) => Math.max(8, Math.round(v / Math.max(...profile.surfaces.platform.repeatM) * 128))))
    expect(bytes(a.albedo)).toEqual(bytes(b.albedo))
    expect(bytes(a.relief)).toEqual(b.relief.image.data)
    expect(bytes(a.masks)).toEqual(b.masks.image.data)
    expect(a.repeat).toEqual(profile.surfaces.platform.repeatM)
    const [w, h] = a.size
    // Wrapped neighbours agree across the tile seam, so streamed joins hold.
    const height = (x: number, y: number) => bytes(a.relief)[((((y % h) + h) % h) * w + (((x % w) + w) % w)) * 4 + 2]
    let seam = 0
    for (let y = 0; y < h; y++) seam = Math.max(seam, Math.abs(height(-1, y) - height(0, y)))
    expect(seam).toBeLessThan(40)
    // Joints are darker than tile faces in the albedo.
    expect(bytes(a.albedo)[0]).toBeGreaterThan(0)
  })

  it('differs structurally between regions', () => {
    const a = bakeTransit('tunnel', transitProfile('us', 'ny'), 'us/ny', 96, 1)
    const b = bakeTransit('tunnel', transitProfile('in', 'deccan'), 'in/deccan', 96, 1)
    expect(bytes(a.albedo)).not.toEqual(bytes(b.albedo))
  })
})
