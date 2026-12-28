import { describe, expect, it } from 'vitest'
import { STATION_PROFILES, stationProfile, stationProfileFor, stationProfileKey } from '../src/meshes/metro-station-profile'
import { COUNTRIES } from '../src/world/looks/index'
import { REGIONS } from '../src/world/looks/regions'

describe('station profiles', () => {
  const keys = Object.keys(COUNTRIES).flatMap((code) => [code, ...(REGIONS[code] ?? []).map((r) => `${code}-${r.id}`)])

  it('has an explicit profile for every country and named region, with no fallback', () => {
    expect(keys).toHaveLength(54)
    for (const key of keys) expect(STATION_PROFILES[key], key).toBeDefined()
    for (const key of Object.keys(STATION_PROFILES)) expect(keys, key).toContain(key)
    for (const code of Object.keys(COUNTRIES)) {
      expect(stationProfileFor(code)).toBe(STATION_PROFILES[code])
      for (const region of REGIONS[code] ?? []) expect(stationProfileFor(code, region.id)).toBe(STATION_PROFILES[`${code}-${region.id}`])
    }
    expect(() => stationProfileFor('zz')).toThrow(/No metro station profile/)
    expect(() => stationProfileFor('us', 'nowhere')).toThrow(/No metro station profile/)
  })

  it('varies structure, not only colour, across the explicit profiles', () => {
    const structural = new Set<string>()
    for (const p of Object.values(STATION_PROFILES)) {
      expect(p.baySpacing).toBeGreaterThanOrEqual(4.5)
      expect(p.baySpacing).toBeLessThanOrEqual(7)
      expect(p.columnWidth).toBeGreaterThanOrEqual(.4)
      expect(p.columnWidth).toBeLessThanOrEqual(.8)
      expect(p.roofRise).toBeGreaterThanOrEqual(0)
      expect(p.roofRise).toBeLessThanOrEqual(.75)
      structural.add([p.roofStyle, p.baySpacing, p.columnWidth, p.columnFlare, p.glazing, p.benchStyle, p.drains].join('/'))
    }
    expect(structural.size).toBeGreaterThanOrEqual(40)
    expect(new Set(Object.values(STATION_PROFILES).map((p) => p.roofStyle)).size).toBeGreaterThanOrEqual(5)
  })

  it('resolves lender codes, keys and legacy lookups', () => {
    expect(stationProfileKey('KE', 'West')).toBe('ke-west')
    expect(stationProfileFor('ke', 'west')).toBe(STATION_PROFILES['ke-west'])
    expect(stationProfile('FR')).toEqual(STATION_PROFILES.fr)
    expect(stationProfile('in-deccan')).toBe(STATION_PROFILES['in-deccan'])
    expect(STATION_PROFILES.fr.platformLabel).toBe('Quai')
    expect(STATION_PROFILES.us.glazing).toBe(false)
  })
})
