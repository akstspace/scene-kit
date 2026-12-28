/** Explicit station-architecture variants for every supported profile country and
 * named region. These are reusable visual starting points, not claims about a
 * particular transit agency. Every dimension stays inside the station's shared
 * shelter envelope and platform clearances, and every key is listed here: there
 * is no silent generic fallback. */
export type RoofStyle = 'curve' | 'flat' | 'sawtooth' | 'barrel' | 'mono' | 'gable'
export type BenchStyle = 'slat' | 'perch' | 'moulded'

export interface StationProfile {
  /** Canopy silhouette */
  roofStyle: RoofStyle
  /** Roof rise above the eaves line, metres */
  roofRise: number
  /** Distance between canopy columns, metres */
  baySpacing: number
  columnWidth: number
  /** Columns flare into a capital under the canopy */
  columnFlare: boolean
  roofColour: number
  fasciaColour: number
  columnColour: number
  /** Glass wind screens along the outer edge */
  glazing: boolean
  benchStyle: BenchStyle
  /** Gutter downpipes at the columns */
  drains: boolean
  /** Darker plinth band at the platform base */
  plinthBand: boolean
  signColour: number
  platformLabel: string
  exitLabel: string
}

type Row = [RoofStyle, number, number, number, boolean, number, number, number, boolean, BenchStyle, boolean, boolean, number, string, string]
const row = (v: Row): StationProfile => ({
  roofStyle: v[0], roofRise: v[1], baySpacing: v[2], columnWidth: v[3], columnFlare: v[4],
  roofColour: v[5], fasciaColour: v[6], columnColour: v[7], glazing: v[8], benchStyle: v[9],
  drains: v[10], plinthBand: v[11], signColour: v[12], platformLabel: v[13], exitLabel: v[14],
})

export const STATION_PROFILES: Record<string, StationProfile> = {
  // United States
  us: row(['flat', .08, 6.0, .54, false, 0x848b8a, 0x37434b, 0xb1aba1, false, 'perch', true, true, 0x151f34, 'Platform', 'Exit']),
  'us-ny': row(['mono', .32, 5.4, .48, false, 0x7d858a, 0x232a30, 0xa8a29a, false, 'slat', true, true, 0x10151c, 'Platform', 'Exit']),
  'us-ne': row(['gable', .55, 5.7, .5, false, 0x6e7a72, 0x3a4640, 0xb5a894, false, 'moulded', true, true, 0x2b332c, 'Platform', 'Exit']),
  'us-sw': row(['flat', .05, 6.6, .62, true, 0xc0a888, 0x7a5a44, 0xc9bda6, false, 'moulded', false, false, 0x4a3826, 'Platform', 'Exit']),
  'us-south': row(['curve', .3, 5.7, .52, false, 0x93a096, 0x44534c, 0xbdb2a4, true, 'slat', true, true, 0x25322b, 'Platform', 'Exit']),
  // India
  in: row(['curve', .49, 5.7, .72, true, 0x8e9798, 0x554961, 0xb1aba1, true, 'slat', true, true, 0x392952, 'Platform', 'Exit']),
  'in-kashmir': row(['gable', .7, 5.1, .56, false, 0x76807c, 0x46524c, 0xae9f8a, true, 'moulded', true, true, 0x2e3b33, 'Platform', 'Exit']),
  'in-raj': row(['flat', .12, 5.4, .66, true, 0xc4a882, 0x8a5f4a, 0xcbb28e, false, 'moulded', true, false, 0x5d3d2b, 'Platform', 'Exit']),
  'in-deccan': row(['curve', .49, 5.7, .72, true, 0x8e9798, 0x554961, 0xb1aba1, true, 'slat', true, true, 0x392952, 'Platform', 'Exit']),
  'in-south': row(['curve', .42, 6.3, .6, true, 0x9aa39c, 0x4a5a52, 0xb7ab9a, true, 'perch', true, true, 0x2d3d35, 'Platform', 'Exit']),
  'in-west': row(['barrel', .38, 5.4, .58, false, 0x8b9296, 0x4c4a44, 0xaba196, true, 'slat', true, true, 0x2c2c2c, 'Platform', 'Exit']),
  // France
  fr: row(['curve', .24, 5.7, .48, false, 0x85938c, 0x346359, 0xb9b2a4, true, 'slat', true, false, 0x1d3a34, 'Quai', 'Sortie']),
  'fr-paris': row(['curve', .2, 4.8, .44, true, 0x9aa39c, 0x2e4a42, 0xc0b8a8, true, 'slat', true, false, 0x17302a, 'Quai', 'Sortie']),
  'fr-alsace': row(['gable', .62, 5.1, .54, false, 0x7a4a3e, 0x5d3a34, 0xbfae96, false, 'moulded', true, true, 0x3d2a24, 'Quai', 'Sortie']),
  'fr-midi': row(['mono', .28, 6.0, .56, true, 0xd8bc94, 0xa8764e, 0xe2d2b4, false, 'moulded', false, false, 0x6e4c2e, 'Quai', 'Sortie']),
  'fr-nord': row(['gable', .5, 5.4, .52, false, 0x6e7672, 0x3c4540, 0xb3a88e, false, 'slat', true, true, 0x27302c, 'Quai', 'Somit']),
  // Germany
  de: row(['flat', .1, 6.0, .5, false, 0x8b9296, 0x3c454c, 0xaea89c, true, 'slat', true, true, 0x222a30, 'Bahnsteig', 'Ausgang']),
  'de-south': row(['gable', .58, 5.4, .56, false, 0x7d6a58, 0x54483c, 0xbcae96, false, 'moulded', true, true, 0x382f24, 'Bahnsteig', 'Ausgang']),
  'de-north': row(['mono', .3, 6.3, .54, false, 0x9a4438, 0x6e322a, 0xb09a84, false, 'perch', true, true, 0x452220, 'Bahnsteig', 'Ausgang']),
  // Italy
  it: row(['curve', .3, 5.7, .56, true, 0xa89a84, 0x6e5a44, 0xc4b298, true, 'slat', true, true, 0x463824, 'Marciapiede', 'Uscita']),
  'it-rome': row(['flat', .06, 5.1, .6, true, 0xb5a68a, 0x77664c, 0xcdbb9e, false, 'moulded', true, true, 0x4c4030, 'Marciapiede', 'Uscita']),
  'it-venice': row(['barrel', .34, 4.8, .5, false, 0x9db0a4, 0x50665a, 0xb9bdae, true, 'perch', true, true, 0x32453c, 'Marciapiede', 'Uscita']),
  'it-south': row(['mono', .26, 6.0, .58, true, 0xdcc49c, 0xa8885e, 0xe4d4ae, false, 'moulded', false, false, 0x6a5636, 'Marciapiede', 'Uscita']),
  // Spain
  es: row(['curve', .34, 5.7, .54, false, 0xa8a094, 0x5e5648, 0xc0b6a2, true, 'slat', true, true, 0x3c362a, 'Andén', 'Salida']),
  'es-andalucia': row(['flat', .08, 6.3, .62, true, 0xd8c096, 0xa87e52, 0xe0cda6, false, 'moulded', false, false, 0x6a4e2e, 'Andén', 'Salida']),
  'es-north': row(['gable', .54, 5.4, .56, false, 0x77807a, 0x46504a, 0xb2aa98, false, 'slat', true, true, 0x2e3832, 'Andén', 'Salida']),
  // Great Britain
  gb: row(['curve', .28, 5.7, .52, false, 0x8e9798, 0x37434b, 0xb1aba1, true, 'slat', true, true, 0x1c262c, 'Platform', 'Way out']),
  'gb-cotswold': row(['gable', .6, 5.1, .58, false, 0x6e6252, 0x4c4438, 0xcbb894, false, 'moulded', true, true, 0x332c20, 'Platform', 'Way out']),
  'gb-scotland': row(['barrel', .4, 5.4, .56, false, 0x7e8a8e, 0x424e54, 0xac9a84, true, 'slat', true, true, 0x2a3438, 'Platform', 'Way out']),
  // Japan
  jp: row(['flat', .14, 6.0, .46, false, 0xa0a8a4, 0x37645d, 0xbcb6aa, true, 'perch', true, true, 0x223f3a, 'のりば', '出口']),
  'jp-kansai': row(['mono', .24, 5.4, .48, false, 0x9aa4a0, 0x2e564e, 0xbdb4a4, true, 'perch', true, false, 0x1e3a34, 'のりば', '出口']),
  'jp-north': row(['gable', .66, 5.7, .54, true, 0x8b9296, 0x4a565e, 0xb4ab9c, true, 'moulded', true, true, 0x2e383e, 'のりば', '出口']),
  // China
  cn: row(['curve', .36, 6.0, .58, false, 0x9aa4a8, 0x46545e, 0xb2aa9e, true, 'slat', true, true, 0x2c383e, '站台', '出口']),
  'cn-jiangnan': row(['barrel', .44, 5.4, .52, true, 0xa4aca4, 0x3e5a4e, 0xc4bba6, true, 'slat', true, false, 0x283c34, '站台', '出口']),
  'cn-south': row(['flat', .1, 6.3, .62, false, 0xb8b0a0, 0x6e6250, 0xcac0aa, false, 'perch', true, true, 0x453d2e, '站台', '出口']),
  // Greece
  gr: row(['flat', .1, 5.7, .54, false, 0xd8d2c2, 0x8a7a5e, 0xe6dec9, false, 'moulded', false, false, 0x5a4e38, 'Αποβάθρα', 'Έξοδος']),
  'gr-cyclades': row(['flat', .06, 5.1, .5, true, 0xece6d8, 0x9c8a6a, 0xf2ecdc, false, 'moulded', false, false, 0x665a42, 'Αποβάθρα', 'Έξοδος']),
  // Mexico
  mx: row(['flat', .12, 6.0, .58, true, 0xb8a88e, 0x6e5c44, 0xcac0a6, false, 'moulded', true, true, 0x463a28, 'Andén', 'Salida']),
  'mx-lakes': row(['curve', .3, 5.7, .54, false, 0x8ea89a, 0x4c5e52, 0xbcb4a0, true, 'slat', true, true, 0x2e3e34, 'Andén', 'Salida']),
  'mx-yucatan': row(['mono', .3, 6.3, .6, true, 0xe2cda2, 0xa8885c, 0xece0bc, false, 'moulded', false, false, 0x6a5636, 'Andén', 'Salida']),
  // Türkiye
  tr: row(['curve', .32, 5.7, .56, false, 0xa8a094, 0x5e5648, 0xc0b6a2, true, 'slat', true, true, 0x3c362a, 'Peron', 'Çıkış']),
  'tr-aegean': row(['mono', .26, 6.0, .58, true, 0xd8cbb2, 0x9c8a68, 0xe6dcc2, false, 'moulded', false, false, 0x665a42, 'Peron', 'Çıkış']),
  // Brazil
  br: row(['curve', .3, 5.7, .54, true, 0x9db0a0, 0x4c6650, 0xb8bda8, true, 'slat', true, true, 0x2e4232, 'Plataforma', 'Saída']),
  'br-bahia': row(['barrel', .38, 5.4, .58, false, 0xb8c4b4, 0x5e7a5e, 0xc9d2bc, true, 'perch', true, false, 0x3c523e, 'Plataforma', 'Saída']),
  // Kenya (lender for West/East Africa)
  ke: row(['flat', .12, 6.3, .58, false, 0xa89a84, 0x5e5240, 0xbcb098, false, 'moulded', true, true, 0x3c3426, 'Platform', 'Exit']),
  'ke-west': row(['curve', .34, 6.0, .56, false, 0x9aa884, 0x4e5e44, 0xb3ab94, true, 'slat', true, false, 0x2e3c28, 'Platform', 'Exit']),
  'ke-south': row(['gable', .52, 5.7, .6, false, 0x8a7a66, 0x554a3c, 0xb4a888, false, 'perch', true, true, 0x362e24, 'Platform', 'Exit']),
  // Thailand (lender for Southeast Asia and the Pacific)
  th: row(['barrel', .42, 5.7, .56, false, 0x9fb4ac, 0x3e6258, 0xbccbbe, true, 'slat', true, true, 0x263f38, 'ชานชาลา', 'ทางออก']),
  'th-north': row(['gable', .64, 5.4, .58, true, 0x7d6a52, 0x54463a, 0xbfae96, true, 'moulded', true, true, 0x382e24, 'ชานชาลา', 'ทางออก']),
  // Netherlands
  nl: row(['mono', .3, 6.0, .5, false, 0x8b9296, 0x3c454c, 0xaea89c, true, 'perch', true, true, 0x222a30, 'Perron', 'Uitgang']),
  'nl-zaan': row(['gable', .58, 5.1, .54, false, 0x3f5c4c, 0x2c4438, 0x9a8f78, false, 'moulded', true, true, 0x1e2e26, 'Perron', 'Uitgang']),
  'nl-limburg': row(['flat', .08, 5.7, .56, false, 0xcac0aa, 0x84745a, 0xdcd2ba, false, 'slat', true, false, 0x564a36, 'Perron', 'Uitgang']),
  // United Arab Emirates (lender for the Gulf and North Africa)
  ae: row(['curve', .4, 6.6, .72, true, 0xb4a89a, 0x786b5e, 0xcfc2ae, true, 'slat', true, true, 0x4c4436, 'رصيف', 'مخرج']),
  'ae-old': row(['flat', .1, 5.4, .62, true, 0xd8c096, 0x9c7c54, 0xe4d0a4, false, 'moulded', false, false, 0x654e34, 'رصيف', 'مخرج']),
}

export const stationProfileKey = (country: string, region = '') => region ? `${country.toLowerCase()}-${region.toLowerCase()}` : country.toLowerCase()

/** The explicit profile for a profile-country code and optional region id.
 * The country may be any supported lender code; unknown keys are a programming
 * error and throw instead of silently falling back. */
export function stationProfileFor(country: string, region = ''): Readonly<StationProfile> {
  const key = stationProfileKey(country, region)
  const profile = STATION_PROFILES[key]
  if (!profile) throw new Error(`No metro station profile for ${key}`)
  return profile
}

/** Backwards-compatible lookup by ISO or by `country-region` key. */
export function stationProfile(region: string): Readonly<StationProfile> {
  const key = region.toLowerCase()
  if (STATION_PROFILES[key]) return STATION_PROFILES[key]
  const dash = key.indexOf('-')
  if (dash > 0) return stationProfileFor(key.slice(0, dash), key.slice(dash + 1))
  return stationProfileFor(key)
}
