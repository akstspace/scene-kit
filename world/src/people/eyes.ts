import { RESIDUALS } from './likeness'

// Neutral lid landmarks traced on the original head charts. Both eyes use
// the same measurements, in millimetres after applying the local chart scale.
// The final column controls the neutral pupil size.
type Eye = readonly [halfWidth: number, upper: number, lower: number, tilt: number,
  fold: number, irisRadius: number, outerDrop: number, dilation: number]

/** Linear RGB response of the iris fibres and warmth of the inner ring.
 * Fit to the mid-iris in diffuse light. The head, including each shared-chart
 * variant, owns this colour. The same values follow both eyes through a turn. */
export const IRIDES: Record<string, readonly [red: number, green: number, blue: number, warmth: number]> = {
  beard:          [.49,.333,.248,.14],
  'man-casual':   [.417,.293,.255,.09],
  'man-coat':     [.77,.88,1.04,.04],
  'man-hoodie':   [.183,.137,.129,.07],
  'man-kurta':    [.445,.303,.269,.12],
  'man-polo':     [.397,.288,.256,.11],
  'man-shirt':    [.838,.781,.582,.22],
  'man-suit':     [.601,.471,.325,.12],
  'man-tourist':  [.25,.15,.12,.09],
  'man-worker':   [.127,.095,.077,.06],
  monk:           [.335,.285,.266,.08],
  shorn:          [.628,.626,.482,.19],
  'woman-blazer': [.255,.219,.209,.07],
  'woman-denim':  [.711,.893,1.134,.025],
  'woman-dress':  [.804,.887,.653,.17],
  'woman-elder':  [.481,.479,.445,.11],
  'woman-hijab':  [.402,.329,.285,.08],
  'woman-jogger': [.227,.167,.147,.06],
  'woman-kurti':  [.331,.224,.205,.07],
  'woman-sari':   [.465,.339,.312,.13],
  'woman-trench': [.286,.197,.183,.06],
}

// Changes to aperture width, canthal tilt and lid midpoint in mm. Shift
// skin around the globe, keeping the pupil centres registered to the face.
const corners: Record<string, readonly [width: number, tilt: number, down: number]> = {
  beard: [.8,.1,.15], 'man-casual': [.2,-.9,.9], 'man-coat': [-.3,-.6,.75],
  'man-hoodie': [0,0,.55], 'man-kurta': [-.9,-.3,.35], 'man-polo': [-.4,.6,.55],
  'man-shirt': [1.3,-.1,.4], 'man-suit': [.5,.3,.2], 'man-tourist': [0,0,0],
  'man-worker': [-.2,-1.4,.3], monk: [-.4,-.5,.1], shorn: [0,-.5,.45],
  'woman-blazer': [-1.9,-1.3,.1], 'woman-denim': [.4,-.1,.15], 'woman-dress': [-.1,0,.55],
  'woman-elder': [-.8,-.3,-.4], 'woman-hijab': [1.2,-.6,.45], 'woman-jogger': [1.3,.5,.6],
  'woman-kurti': [1,.1,.85], 'woman-sari': [0,.6,.6], 'woman-trench': [-.3,0,.55],
}

// Vertical residuals at the upper and lower margins (average of three
// landmarks around each pupil), in nominal mm, positive towards the chin.
// Leave covered eyes alone. A low upper margin can coexist with a low rim.
const margins: Record<string, readonly [top: number, bottom: number]> = {
  beard:[.10,.04], 'man-casual':[1.24,.27], 'man-coat':[1.09,-.15],
  'man-hoodie':[.67,.26], 'man-kurta':[.62,.15], 'man-polo':[.44,.50],
  'man-shirt':[.05,.57], 'man-suit':[-.22,.16], 'man-tourist':[0,0],
  'man-worker':[.71,-.35], monk:[-.12,-.03], shorn:[.72,.32],
  'woman-blazer':[.87,-.21], 'woman-denim':[.15,-.05], 'woman-dress':[.26,.70],
  'woman-elder':[-.18,-.12], 'woman-hijab':[.76,.28], 'woman-jogger':[.60,.68],
  'woman-kurti':[.96,.70], 'woman-sari':[.70,.10], 'woman-trench':[.64,.59],
}

/** Share one fitted opening between the socket mesh and moving eyelids. */
export function fittedEyes(chart: string, id?: string): Eye {
  const eyes = EYES[chart]
  if (!id) return eyes
  const [radius, upper, lower, tilt, ...rest] = eyes, gap = RESIDUALS[id][5]
  const [width, slope, down] = corners[id], [top, bottom] = margins[id]
  return [radius + .38*width, upper + .44*gap - .65*down - .62*top,
    lower + .26*gap + .65*down + .62*bottom, tilt + .34*slope, ...rest]
}

/** Blink centred on the first fully shut instant. A short hold ensures
 * complete closure even when the peak falls between two frames at 24 fps. */
export function blinkAt(seconds: number) {
  const u = Math.min(1, Math.max(0, seconds < 0 ? 1 + seconds / .071 : 1 - (seconds - .043) / .123))
  return u * u * (3 - 2 * u)
}

/** A short, smooth saccade, followed by a much longer fixation. Each
 * person has their own phase. Absolute time makes cuts and seeks agree. */
export function glanceAt(time: number, id: number) {
  const phase = time * 1.3 + id * .713, n = Math.floor(phase)
  const u = Math.min(1, (phase - n) / .104), k = u*u*(3 - 2*u)
  const a = n * 12.9 + id * 3.71
  return .3 * ((1-k) * Math.sin(a - 12.9) + k * Math.sin(a))
}

export const EYES: Record<string, Eye> = {
  'man-casual':   [15.1, 4.7, 4.2,  .48, 3.8, 6.05,  .9, .88],
  'man-coat':     [14.2, 4.9, 3.6, -.82, 2.8, 5.85, 1.7, .57],
  'man-hoodie':   [15.8, 4.2, 4.1,  .31, 4.8, 6.13,  .8, .97],
  'man-kurta':    [15.4, 4.9, 4.0, -.68, 3.4, 5.98, 1.2, .92],
  'man-polo':     [15.2, 4.3, 4.2, -.55, 4.9, 6.04, 1.1, .83],
  'man-shirt':    [14.9, 4.6, 3.8,  .25, 4.1, 6.10,  .7, .26],
  'man-suit':     [14.0, 3.6, 3.5,  .03, 2.7, 5.92, 1.4, .87],
  'man-tourist':  [14.5, 4.3, 3.8,  .02, 3.4, 6.00,  .9, .73],
  'man-worker':   [15.5, 4.9, 4.4, -.42, 3.8, 6.14, 1.5, .76],
  'woman-blazer': [15.3, 5.0, 4.4, -.18, 4.5, 6.22, 1.1, .96],
  'woman-denim':  [14.8, 5.1, 4.3,  .68, 4.2, 6.03,  .6, .18],
  'woman-dress':  [15.1, 5.4, 4.4,  .42, 3.7, 6.15,  .8, .25],
  'woman-elder':  [14.2, 4.0, 3.4, -.69, 3.1, 5.95, 1.1, .48],
  'woman-hijab':  [14.9, 5.3, 4.4,  .64, 4.6, 6.18,  .8, .75],
  'woman-jogger': [16.4, 4.1, 4.2,  .94, 4.4, 6.25,  .3, .92],
  'woman-kurti':  [14.7, 5.2, 4.1,  .57, 3.5, 6.15,  .7, .74],
  'woman-sari':   [15.5, 4.9, 4.0, -.32, 4.0, 6.16, 1.3, .95],
  'woman-trench': [14.1, 4.1, 3.7,  .78, 2.1, 6.06,  .7, .81],
}

// First pair: fullness of the upper arc and temporal bias of the lower
// margin, estimated on the original head charts. Last pair: row of the
// central lid crease in the two 64-row upper strips, in atlas order.
// A hooded eye can have its crease twice as close to the lashes.
export const ARCS: Record<string, readonly [number, number, number, number]> = {
  'man-casual':   [.32, .20, 25, 25],
  'man-coat':     [.12, .28, 32, 32],
  'man-hoodie':   [.08, .27, 17, 19],
  'man-kurta':    [.24, .12, 17, 25],
  'man-polo':     [.13, .22, 23, 23],
  'man-shirt':    [.24, .15, 18, 18],
  'man-suit':     [.15, .16, 14, 27],
  'man-tourist':  [.16, .21, 22, 26],
  'man-worker':   [.06, .23, 33, 30],
  'woman-blazer': [.36, .12, 31, 34],
  'woman-denim':  [.17, .24, 26, 26],
  'woman-dress':  [.29, .21, 28, 30],
  'woman-elder':  [.09, .11, 21, 24],
  'woman-hijab':  [.26, .13, 24, 29],
  'woman-jogger': [-.14,.28, 26, 26],
  'woman-kurti':  [.41, .18, 30, 32],
  'woman-sari':   [.33, .24, 31, 33],
  'woman-trench': [.04, .11, 19, 23],
}

/** Shared between the vertex displacement and the colour pass. Distances
 * in metres, w increases outwards in either eye. Each arc terminates at the
 * same two canthi. Return upper, lower, neutral upper, horizontal envelope. */
export const LID_ARC = /* glsl */ `
  vec4 lidArc(float w, vec4 lids, vec4 optics, vec2 arc, vec4 face, vec4 expr, float nearTarget, float side) {
    float u = clamp(w,-1.,1.), span = 1.-u*u;
    float arch = span*(1.+(.68*arc.x-.17)*u*u);
    float outer = (lids.w+.00019)*u - .00094 - .00029*u*u;
    float down = max(0.,-face.w), joy = max(0.,expr.y);
    // The lower margin rounds out behind the tear duct; its low point
    // lies temporal to the pupil. The upper lid peaks on the nasal side.
    float lower = span*(1.+.23*u*u+.68*arc.y*u);
    float lift = joy*(.00102+.00055*smoothstep(.04,.86,expr.x));
    float bottom = outer + lower*(.00085-lids.z+.00135*expr.w+.00078*face.y+lift+.00052*face.w-.00048*down);
    float asymmetry = side*clamp((arc.x-arc.y)*.0011,-.00024,.00024);
    float neutral = outer + arch*(.00088+lids.y+asymmetry-(.00069*optics.z+.00058)*u);
    float relax = .00008+.00016*smoothstep(.0037,.0054,lids.y);
    float raised = neutral + arch*(-relax-.00176*expr.w+.00153*face.w-.00057*nearTarget-.00034*joy);
    return vec4(mix(max(raised,bottom),bottom,face.y),bottom,neutral,span);
  }`
