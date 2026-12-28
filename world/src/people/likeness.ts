/** Differences between the levelled frontal portrait and the original mesh,
 * in thousandths of the distance between iris centres. The first three are
 * vertical (positive down). Both feature widths are full widths. The last
 * six are half widths, sampled from the cheek to the curve of the chin.
 * The scalp variants have independent fits even when sharing a UV chart. */
type Fit = readonly [nose: number, lip: number, chin: number, mouthWidth: number, noseWidth: number,
  cheek: number, mid: number, lower: number, angle: number, jaw: number, chinSide: number]

export const FITS: Record<string, Fit> = {
  beard:          [ 71,  85, 114, -68,-15, -40, -30, -16,  -8,  -7,  -8],
  'man-casual':   [-55, -46,  47, -83,-47, -63, -13,  41,  88, 120,  94],
  'man-coat':     [-86,-114, -72,-113,-32,  58,  55,  55,  76,  89,  73],
  'man-hoodie':   [-57, -49,  25, -43,  3,  21,  39,  60,  66,  41,  14],
  'man-kurta':    [ 31,  74, 161,-228,-83, -53, -45, -36, -19,  14,  13],
  'man-polo':     [ 33,  30,  88,-139,-62,  38,  82, 124, 142, 140, 100],
  'man-shirt':    [ 16,  43, 123,-107,-61, -30,  -6,  12,  19,  10,  -5],
  'man-suit':     [  3,  45, 112,-122,-39,  83,  95, 108, 119, 127,  73],
  'man-tourist':  [  1,  19,  81, -64,-55,  60, 100, 137, 157, 147, 103],
  'man-worker':   [-92, -88, -82, -93,  0, -29,  14,  59,  85,  87,  55],
  monk:           [-36, -36,  64,-135,-22,  87, 124, 158, 174, 172,  91],
  shorn:          [-72, -29, 131, -27,-28,  20,  68, 118, 152, 158, 103],
  'woman-blazer': [-80, -67,  51, -88,-40, 114, 159, 195, 203, 189, 116],
  'woman-denim':  [-39, -20,  -1,-124,-71,  13,  49,  80, 110, 104,  65],
  'woman-dress':  [-39,  -2,  51,-175,-82,  84,  95,  95,  99,  78,  38],
  'woman-elder':  [-89, -94, -52, -87,-62,  59, 111, 175, 248, 304, 253],
  'woman-hijab':  [  9,  14,  45, -86,-21, -63, -46, -28,  19,  52,  46],
  'woman-jogger': [-30, -12, -21,-143,-46, -40, -16,  13,  43,  28,  -1],
  'woman-kurti':  [ 34,  43,  98,-132,-65,  48,  68,  83,  94,  79,  39],
  'woman-sari':   [-47, -53,  21,-163,-49,  42,  96, 140, 164, 172, 107],
  'woman-trench': [-43, -31, 157, -83,-27, 113, 123, 133, 145, 156, 104],
}

// Neutral portrait minus the first fitted mesh, in mm at 61 mm between
// pupils. Keep these separate from FITS: they include the effect of the UV
// registration, and of the jaw sweeping upwards towards the ears.
type Residual = readonly [mouth: number, upper: number, lower: number, corner: number,
  rightMinusLeft: number, opening: number, noseWidth: number, chinHeight: number, lipHeight: number]
export const RESIDUALS: Record<string, Residual> = {
  beard:          [-5.3,  .1, -.3, -.2,  .7,  .5, -2.5,  .8, 3.4],
  'man-casual':   [-1.1, -.2,-1.4,-2.8,-1.6, -.4, -3.4, 2.3,  .7],
  'man-coat':     [ 3.1,  .5, -.3,-2.8, 1.1, -.8, -1.2, 2.0, 1.2],
  'man-hoodie':   [ 1.1, 4.5, 2.2,-1.8, 1.1, -.7,   .4,-1.2,-1.5],
  'man-kurta':    [-1.0, 1.5,  .3,-3.2,-1.6, -.5, -3.6, 4.7, 1.0],
  'man-polo':     [ -.4,   0,-1.2,-3.7, -.4,  .6, -3.2, 1.0,  .1],
  'man-shirt':    [ 1.7,  .3, 1.2,-2.1,  .5, 1.6, -1.5, 3.1, 2.1],
  'man-suit':     [-4.0, 1.8, 1.3,-3.5, 1.3, 1.1,  -.9, 1.7, 1.6],
  'man-tourist':  [  .2, -.3,-1.8,-2.9, -.4,   0, -1.9, -.7, -.7],
  'man-worker':   [-3.6,  .7,-1.2,-3.6, 1.6,-1.2, -1.6,-2.6,   0],
  monk:           [-4.4, 2.3, 1.7,-4.6,  .8, 1.1,   .3, 3.0, 1.7],
  shorn:          [ 1.9,  .5, -.3,-2.8, 1.0,  .5,  -.9, 6.9, 2.7],
  'woman-blazer': [-3.5, 1.0, -.4,-3.3,  .9,-1.6, -3.3, 1.2, -.2],
  'woman-denim':  [ 3.7,  .6, -.2,-2.1,  .7,  .5,  -.6,   0, -.1],
  'woman-dress':  [  .8, 1.4, -.3,-3.9,-1.2,  .9, -1.3,  .4, 1.2],
  'woman-elder':  [-2.0,  .8, -.8,-3.3, 1.1, 1.2, -2.5, -.8, -.5],
  'woman-hijab':  [ 2.4,  .7,  .6,-1.1, -.7,  .1,  -.7, 1.5, 1.0],
  'woman-jogger': [ -.5, 3.0, 2.3,-1.0,-1.1, 1.0, -1.3,-2.0, -.8],
  'woman-kurti':  [  .9, 2.0,  .2,-1.7, -.2,  .1, -2.2, 1.7,  .3],
  'woman-sari':   [  .5,  .4, -.6,-3.8, 1.1,  .2, -1.9, 2.3,  .5],
  'woman-trench': [ -.7,  .7,-1.6,-2.6,  .7,  .9,  -.5, 3.4,  .4],
}

// Arch width includes the strip's dark side margins. A neutral portrait
// constrains width and lip volume, but not hidden teeth or muscle travel.
// Art-direct these independently, including which corner leads the smile.
type Smile = readonly [arch: number, drop: number, bias: number, spread: number,
  lift: number, upperLift: number, restraint: number]
export const SMILES: Record<string, Smile> = {
  beard:          [58.0, 2.1, -.44, 6.2, 5.3, 2.9, .31],
  'man-casual':   [56.4, 2.9,  .68, 7.1, 6.9, 3.8, .36],
  'man-coat':     [54.1, 1.3, -.55, 5.1, 6.3, 2.6, .53],
  'man-hoodie':   [59.4, 2.8,  .26, 7.3, 6.9, 4.4, .45],
  'man-kurta':    [52.7, 1.7,  .43, 5.6, 6.7, 2.8, .47],
  'man-polo':     [57.4, 1.9, -.82, 6.6, 8.6, 3.2, .38],
  'man-shirt':    [55.1, 2.4, -.32, 7.7, 7.6, 3.6, .49],
  'man-suit':     [55.9, 1.8, -.74, 5.9, 7.3, 3.2, .52],
  'man-tourist':  [57.7, 2.3,  .53, 6.5, 7.5, 3.8, .36],
  'man-worker':   [56.8, 2.7, -.67, 7.1, 8.1, 3.6, .36],
  monk:           [56.5, 1.6,  .38, 5.4, 7.6, 2.7, .56],
  shorn:          [58.3, 2.5, -.49, 7.4, 7.9, 4.1, .32],
  'woman-blazer': [60.2, 2.2, -.62, 6.5, 7.7, 3.9, .41],
  'woman-denim':  [56.4, 2.9,  .56, 8.1, 6.9, 4.2, .38],
  'woman-dress':  [53.8, 2.6,  .71, 7.2, 8.3, 3.8, .43],
  'woman-elder':  [58.7, 1.2, -.29, 5.8, 7.5, 2.9, .51],
  'woman-hijab':  [56.2, 2.1,  .46, 6.7, 6.2, 3.6, .39],
  'woman-jogger': [58.5, 2.8,  .85, 7.9, 6.0, 4.6, .33],
  'woman-kurti':  [56.8, 2.6,  .48, 7.3, 7.9, 4.3, .46],
  'woman-sari':   [55.7, 1.9, -.58, 6.1, 8.2, 3.4, .48],
  'woman-trench': [56.1, 2.3,  .39, 6.8, 7.1, 3.9, .42],
}

// Position of the outer lip in the existing chart, in columns from centre.
// The mouth colour extends beyond the moving seam on most of the charts.
// Second column: remaining full-width correction in nominal millimetres.
export const LIP_CORNERS: Record<string, readonly [column: number, width: number]> = {
  beard: [5.85,-2.5], 'man-casual': [6.75,.5], 'man-coat': [6.42,1.0],
  'man-hoodie': [8.2,.8], 'man-kurta': [7.28,.5], 'man-polo': [6.25,1.1],
  'man-shirt': [6.95,3.6], 'man-suit': [8.06,1.1], 'man-tourist': [7.47,2.4],
  'man-worker': [5.85,2.1], monk: [8.06,1.4], shorn: [6.95,1.6],
  'woman-blazer': [8.28,1], 'woman-denim': [8.06,3.9], 'woman-dress': [7.9,4.8],
  'woman-elder': [7.01,2.3], 'woman-hijab': [6.89,1.9], 'woman-jogger': [8.76,1.1],
  'woman-kurti': [7.82,2.3], 'woman-sari': [7.61,3.4], 'woman-trench': [6.91,1.5],
}

export function expressionFit(id: string, face: number[]) {
  const [arch, drop, bias, spread, lift, upper, restraint] = SMILES[id]
  const mm = 2*face[0]/61
  // The painted commissure and the inner edge of the opening have different
  // spans. The pull must keep rising past the latter, even on the widest chart.
  const [column] = LIP_CORNERS[id]
  return {
    jaw: [face[5], arch*mm, drop*mm, bias*mm],
    smile: [spread*mm, lift*mm, upper*mm, restraint],
    rim: [column, .48*column, column+5.5, Math.max(0, column-6)*mm],
  }
}

export const levels = [.10,.35,.55,.70,.82,.92] as const
// Additional half-width in mm for contours which stayed visibly pinched
// after the initial fit. Avoid moving the temples under a hat or glasses.
const jawFill: Record<string, readonly [cheek: number, jaw: number]> = {
  'man-casual': [0, 2.3], 'man-coat': [1.7, 3.1], 'man-hoodie': [.4, 1.7],
  'man-tourist': [1.1, 1.8], 'man-worker': [0, 3.1], monk: [1.9, 2.1],
  shorn: [.9, 3.2], 'woman-blazer': [1.5, 3.7], 'woman-sari': [.6, 1.7],
}
export function jawOffset(id: string, fraction: number) {
  const fill = jawFill[id]
  if (!fill) return 0
  const t = Math.max(0, Math.min(1, (fraction-.32)/.44))
  return fill[0]+(fill[1]-fill[0])*t*t*(3-2*t)
}

/** Hermite interpolation in eye-to-chin units. Unequal distances between
 * samples need unequal tangent scales. Flatten at extrema and where the
 * outline meets its constant extensions above the cheeks and below the jaw. */
export function outlineOffset(id: string, fraction: number) {
  const f = FITS[id]
  if (fraction <= levels[0]) return f[5]
  if (fraction >= levels[5]) return f[10]
  let i = 0
  while (fraction > levels[i+1]) i++
  const width = levels[i+1]-levels[i], t = (fraction-levels[i])/width
  const a = f[5+i], b = f[6+i]
  function slope(j: number) {
    if (j === 0 || j === levels.length-1) return 0
    const left = (f[5+j]-f[4+j])/(levels[j]-levels[j-1])
    const right = (f[6+j]-f[5+j])/(levels[j+1]-levels[j])
    return left*right <= 0 ? 0 : 2*left*right/(left+right)
  }
  return a+(b-a)*t*t*(3-2*t)+width*t*(1-t)*(slope(i)*(1-t)-slope(i+1)*t)
}
