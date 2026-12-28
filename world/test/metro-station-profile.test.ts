import { describe, expect, it } from 'vitest'
import { stationProfile } from '../src/meshes/metro-station-profile'

describe('station profiles', () => {
  it('provides distinct structural choices for the supported metro regions', () => {
    const regions=['in','th','ae','fr','us','jp']
    const designs=regions.map(region => {
      const p=stationProfile(region)
      expect(p.roofRise).toBeGreaterThanOrEqual(0)
      expect(p.roofRise).toBeLessThanOrEqual(.49)
      expect(p.columnWidth).toBeGreaterThan(.4)
      return [p.roofRise,p.columnWidth,p.glazing].join('/')
    })
    expect(new Set(designs).size).toBe(regions.length)
    expect(stationProfile('fr').platformLabel).toBe('Quai')
    expect(stationProfile('us').glazing).toBe(false)
  })

  it('handles unknown and uppercase region codes predictably', () => {
    expect(stationProfile('FR')).toEqual(stationProfile('fr'))
    expect(stationProfile('unknown')).toEqual(stationProfile(''))
  })
})
