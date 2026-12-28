/** Visual starting points, not claims about a particular transit agency. Dimensions
 * stay inside the station's shared shelter envelope and platform clearances. */
export interface StationProfile {
  roofRise: number
  columnWidth: number
  roofColour: number
  fasciaColour: number
  glazing: boolean
  platformLabel: string
  exitLabel: string
}

const generic: StationProfile = { roofRise:.35, columnWidth:.62, roofColour:0x8e9798, fasciaColour:0x404c57, glazing:true, platformLabel:'Platform', exitLabel:'Exit' }
const profiles: Record<string, StationProfile> = {
  in: { ...generic, roofRise:.49, columnWidth:.72, fasciaColour:0x554961 },
  th: { ...generic, roofRise:.18, columnWidth:.54, roofColour:0xa6ada9, fasciaColour:0x893d38 },
  ae: { ...generic, roofRise:.30, columnWidth:.78, roofColour:0xb4a89a, fasciaColour:0x786b5e },
  fr: { ...generic, roofRise:.24, columnWidth:.48, roofColour:0x85938c, fasciaColour:0x346359, platformLabel:'Quai', exitLabel:'Sortie' },
  us: { ...generic, roofRise:.08, columnWidth:.54, roofColour:0x848b8a, fasciaColour:0x37434b, glazing:false },
  jp: { ...generic, roofRise:.14, columnWidth:.46, roofColour:0xa0a8a4, fasciaColour:0x37645d },
}

export function stationProfile(region: string): Readonly<StationProfile> {
  return profiles[region.toLowerCase()] ?? generic
}
