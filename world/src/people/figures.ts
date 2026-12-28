import * as THREE from 'three'
import { pics as bodyPics } from '../body/skin'
import { fx } from '../effects/controls'
import { RIM } from '../effects/rim'
import { image } from '../textures/load'
import { LAMP_GLSL, env } from '../world/materials'
import { HAND_WIDE, POSES, handSet, type HandSet } from './hands'
import { Pics } from './pictures'
import { CARDS, CARD_ROWS, BONES, bonesAt, CHIN_ROW, MOUTH_ROW, GUTTER, HEAD_ROWS, Kind, mouthMorph, PARTS, partOf, PICS, VERTS, shape, triangles, trouserColumn, uvs, type Level } from './shape'
import type { Dyed } from './wardrobe'
import { FABRIC, TEXTILE } from './fabric'
import { LID_ARC } from './eyes'
import { CURL_GROOM, FIBRE_LIGHT, LIPS, PORTRAIT_RELIEF, scalpFinish } from './portrait-finish'

/** What else is known about each person, one texel each, after the three texels of every bone. */
export const EXTRA = {
  /** layer of the head, fade, layer of the clothes, skin lighter or darker than pictured */ who: 0,
  /** colour the upper garment is multiplied with, pattern */ dyeA: 1,
  /** the same for the lower garment */ dyeB: 2,
  /** from the skin pictured with the clothes to that of this head; roughness of the upper garment */ skin: 3,
  /** hair, scarf or hat of the head; 1 with a hat, -1 with a wrap */ hair: 4,
  /** colour of the hands, pose of the right hand */ hand: 5,
  /** eyes on the picture: offset, height, metres per unit both ways */ eye: 6,
  /** pose of the left hand, lids 0 open 1 shut, where the eyes look: right, up */ face: 7,
  /** scarf, shawl or mask, and its pattern */ stole: 8,
  /** speech aperture, smile, brow lift, squint */ mouth: 9,
  /** neutral opening by source head chart, see eyes.ts */ lids: 10, iris: 11,
  /** inward rotation for a near subject, signed lip rounding, top and bottom fabric channels */ fixation: 12,
  /** Right eye centre in metres; skirt knee height and seated blend. */ orbit: 13,
  /** Lid curvature and per-eye crease rows. */ arc: 14,
  /** Seam height, dental strip width, incisor drop and corner bias in metres. */ jaw: 15,
  /** Lateral pull, corner and upper lip lift in metres, jaw restraint. */ smile: 16,
  /** Outer lip column, start and end of cheek blend, extra corner lift in metres. */ rim: 17,
  /** Iris response and inner ring warmth, by head ID. */ stroma: 18,
} as const
export const STRIDE = BONES.length * 3 + Object.keys(EXTRA).length
const WIDE = 1024, HIGH = Math.ceil(VERTS / WIDE), FIRST = BONES.length * 3
/** Places are kept as 16 bit steps from this corner; a step is 0.035 mm. */
const LOW = [-1.15, -0.2, -1.15], SPAN = 2.3

const HANDS_HIGH = () => handSetSync!.rows
let handSetSync: HandSet | undefined

const HEAD = () => /* glsl */ `
  ${LID_ARC}
  uniform highp usampler2D uPos; uniform highp sampler2D uBones, uNor, uWgt, uHands;
  attribute vec2 who; attribute vec4 bones; attribute float kind; attribute vec2 card; attribute vec4 photo;
  mat4 boneAt(float b) { int r = int(who.x), x = int(b) * 3; vec4 p = texelFetch(uBones, ivec2(x, r), 0), q = texelFetch(uBones, ivec2(x + 1, r), 0), s = texelFetch(uBones, ivec2(x + 2, r), 0);
    return transpose(mat4(p, q, s, vec4(0., 0., 0., 1.))); }
  // Soft occlusion under the resting palm. Sample the live grip so the
  // shadow moves with the hand and fades as it lifts into a gesture.
  float palmShade(vec3 p, mat4 grip) {
    vec3 heel = (grip*vec4(0.,-.017,-.032,1.)).xyz;
    vec3 reach = mat3(grip)*vec3(0.,-.005,-.113);
    vec3 d = p-heel;
    float along = clamp(dot(d,reach)/max(.0001,dot(reach,reach)),0.,1.);
    d -= reach*along;
    float r = dot(d,d);
    return (1.-.26*along)*(.29*exp(-r*460.)+.46*exp(-r*1260.));
  }
  ivec2 shapeAt() { return ivec2(gl_VertexID % ${WIDE}, int(who.y) * ${HIGH} + gl_VertexID / ${WIDE}); }
  /** Which side of a hand: 1 its back, -1 its palm */
  float handSide = 0.; vec2 skinChart, groom = vec2(0.), eyePlane = vec2(0.); float trousers = 0.;
  vec3 expressionDelta = vec3(0.);
  /** Place, direction and openness of this point, in the person's own space */
  void figure(out vec3 at, out vec3 to, out float open) {
    if (kind == ${Kind.Hand}.) {
      int i = gl_VertexID - ${VERTS}, r = int(who.x); bool left = bones.x > ${BONES.indexOf('gripR')}.5;
      float code = texelFetch(uBones, ivec2(${FIRST} + (left ? ${EXTRA.face} : ${EXTRA.hand}), r), 0)[left ? 0 : 3];
      int a = int(code) / 16, b = int(code) % 16; float k = fract(code);
      ivec2 u = ivec2(i % ${HAND_WIDE}, i / ${HAND_WIDE}), pa = u + ivec2(0, a * ${HANDS_HIGH() * 2}), pb = u + ivec2(0, b * ${HANDS_HIGH() * 2}), n = ivec2(0, ${HANDS_HIGH()});
      vec4 p = mix(texelFetch(uHands, pa, 0), texelFetch(uHands, pb, 0), k), q = mix(texelFetch(uHands, pa + n, 0), texelFetch(uHands, pb + n, 0), k);
      mat4 m = boneAt(bones.x); at = (m * vec4(p.xyz, 1.)).xyz; to = normalize(mat3(m) * q.xyz); open = p.w; handSide = q.w; return;
    }
    // Under a hat no lock stands up.
    if (kind == ${Kind.Hair}. && texelFetch(uBones, ivec2(${FIRST + EXTRA.hair}, int(who.x)), 0).w > .5) { at = vec3(0., 1., 0.); to = vec3(0., 1., 0.); open = 1.; return; }
    ivec2 s = shapeAt(); vec4 w = texelFetch(uWgt, s, 0), n = texelFetch(uNor, s, 0);
    uvec4 rest = texelFetch(uPos, s, 0);
    vec3 p = vec3(rest.xyz) * ${(SPAN / 65535).toExponential(8)} + vec3(${LOW.join(', ')});
    vec3 neutral = p;
    // Both sides of the neckline sample pores in the same rest-space chart.
    skinChart = vec2(p.x + .45 * p.z, p.y);
    // Reuse the head finish bytes on the separate clothing islands.
    if (kind == ${Kind.Cloth}. || kind == ${Kind.Shoe}.) {
      groom = vec2(rest.w & 1u, (rest.w >> 1u) & 1u);
      trousers = float((rest.w >> 2u) & 1u);
    }
    if (kind == ${Kind.Head}. || kind == ${Kind.Hair}.) {
      groom = vec2(rest.w >> 8u, rest.w & 255u) / 255.;
    }
    if (kind == ${Kind.Head}.) {
      eyePlane = vec2(abs(p.x), p.y) - texelFetch(uBones, ivec2(${FIRST + EXTRA.orbit}, int(who.x)), 0).xy;
      vec4 expr = texelFetch(uBones, ivec2(${FIRST + EXTRA.mouth}, int(who.x)), 0);
      // The teeth are rigid in the head frame. Keep the deformed coordinates
      // before skinning, so a moving lip can uncover them without stretching them.
      // The orbicularis keeps the lower lip taut during a grin. A speaking
      // jaw can still reach its full excursion with the same mouth control.
      vec4 jaw = texelFetch(uBones, ivec2(${FIRST + EXTRA.jaw}, int(who.x)), 0);
      vec4 smile = texelFetch(uBones, ivec2(${FIRST + EXTRA.smile}, int(who.x)), 0);
      float jawOpen = expr.x * (1. - smile.w * max(0.,expr.y));
      p.yz += photo.zw * jawOpen;
      // Only the face grid has a lip chart. Other head parts have zeroed photo coordinates.
      if (uv.y < .84 && abs(photo.x) < 12. && abs(photo.y) < 8.) {
        float shape = texelFetch(uBones, ivec2(${FIRST + EXTRA.fixation}, int(who.x)), 0).y;
        if (shape != 0.) {
          float x = abs(photo.x), y = abs(photo.y);
          float lip = (1. - smoothstep(4., 10., x)) * (1. - smoothstep(1., 5., y));
          float cheek = (1. - smoothstep(0., 5., abs(x - 7.))) * (1. - smoothstep(0., 6., abs(photo.y + 2.)));
          // Carry the seam forward with both rims; positive z is into the face.
          p.x -= photo.x * lip * shape * (shape > 0. ? .00092 : .00055);
          p.z -= lip * (.0037 * max(shape, 0.) + .001 * min(shape, 0.));
          p.yz -= cheek * shape * vec2(.0012, .00065);
        }
      }
      if (abs(photo.y + 18.) < 5.) {
        vec4 eye = texelFetch(uBones, ivec2(${FIRST + EXTRA.eye}, int(who.x)), 0);
        vec4 face = texelFetch(uBones, ivec2(${FIRST + EXTRA.face}, int(who.x)), 0);
        vec2 q = eyePlane;
        vec4 aperture = texelFetch(uBones, ivec2(${FIRST + EXTRA.lids}, int(who.x)), 0) * .001;
        vec4 optics = texelFetch(uBones, ivec2(${FIRST + EXTRA.iris}, int(who.x)), 0);
        vec2 arc = texelFetch(uBones, ivec2(${FIRST + EXTRA.arc}, int(who.x)), 0).xy;
        float target = texelFetch(uBones, ivec2(${FIRST + EXTRA.fixation}, int(who.x)), 0).x;
        vec4 lids = lidArc(q.x/(aperture.x*.96),aperture,optics,arc,face,expr,target,sign(uv.x-.5));
        if (eye.x >= 0.) p.z -= lids.w * (.0006 * face.y * exp(-q.y*q.y*24000.)
          + .00087 * exp(-pow(abs(q.y-lids.x-.0009)/.0017, 2.))
          + .00057 * exp(-pow(abs(q.y-lids.y+.0009)/.0016, 2.)));
      }
      // Grid units from the lip seam. Move both lips together so their speech gap survives.
      if (uv.y < .84 && any(notEqual(expr.yzw, vec3(0.)))) {
        float x = abs(photo.x), y = photo.y;
        vec4 rim = texelFetch(uBones, ivec2(${FIRST + EXTRA.rim}, int(who.x)), 0);
        float reach = clamp(x/rim.x,0.,1.);
        float tissue = (1.-smoothstep(rim.x,rim.z,x)) * (1.-smoothstep(.75,6.5,abs(y)));
        // The mouth stretches along its whole width. An early peak in lift
        // kinks the lip seam back down at the ends, especially when closed.
        float corner = reach*reach*(2.-reach) * tissue;
        // A broad smile pulls outwards. Lifting only the lip corners gives
        // a pinched curl while the surrounding face stays expressionless.
        float joy = max(0., expr.y);
        // A broad tooth-showing smile carries the malar pad farther up and
        // back than a closed one. Pursed speech recruits less of the cheek.
        float grin = joy * smoothstep(.04,.86,expr.x) * (1.-max(0.,texelFetch(uBones,ivec2(${FIRST + EXTRA.fixation},int(who.x)),0).y));
        float pull = expr.y * corner;
        float bias = sign(photo.x) * jaw.w;
        // One side engages earlier. Returning to neutral removes the bias;
        // the actor's resting slope is already present in the mesh.
        float lead = bias * joy * (1.7 - .7*joy);
        vec2 travel = mix(vec2(.0047,.0056), smile.xy, joy);
        float spread = smoothstep(0.,rim.x,x)*tissue;
        if (expr.y < 0.) {
          // Retain the original downward pull of a frown.
          spread = .61 * smoothstep(.5,5.5,x) * (1.-smoothstep(5.5,11.,x)) * (1.-smoothstep(.5,6.,abs(y)));
          pull = expr.y * spread;
        }
        p.x += sign(photo.x) * ((travel.x + .42*lead) * expr.y + (.0042*grin-.0016*joy)) * spread;
        p.y += (travel.y + lead + rim.w*joy) * pull + .0031*grin*corner;
        // The middle of the upper lip also lifts, exposing the incisors.
        float lift = (1.-smoothstep(2.,6.,x))*(1.-smoothstep(.75,4.,abs(y+.85)));
        p.y += (smile.z * (.49 + .65*expr.x) * joy + .0021*grin) * lift * (1.-smoothstep(-.5,1.3,y));
        p.z += .0031 * max(0., pull);
        // Both rims thin as the corners move apart. Leave the wet seam and
        // its first half-row untouched so the teeth stay covered at rest.
        float roll = smoothstep(.5,1.9,abs(y)) * (1.-smoothstep(2.,4.,abs(y)));
        p.y += sign(y)*.00165*joy*roll*(1.-smoothstep(rim.y,rim.x,x));
        float cheek = (1. - smoothstep(1., 6., abs(x - 8.))) * (1. - smoothstep(1., 9., abs(y + 11.)));
        p.yz += vec2(.0033, -.0026) * cheek * ((.63 + 100.*smile.y) * joy + .77 * expr.w + .74*grin);
        p.x += sign(photo.x)*(.0024*joy+.0014*grin)*cheek;
        // The soft tissue beside the nose bunches as the cheek lifts.
        float fold = x - mix(4.4,rim.x+.8,smoothstep(-7.3,.5,y));
        p.z += (.0013*joy+.00045*grin) * exp(-.056*(y+3.)*(y+3.)) * (exp(-fold*fold) - .68*exp(-.4*(fold-1.6)*(fold-1.6)));
        float nose = (1. - smoothstep(2., 6., x)) * (1. - smoothstep(1., 5., abs(y + 6.)));
        p.y += nose*(.0013*expr.w+.0011*grin);
        p.x += sign(photo.x)*.0019*grin*exp(-.55*(x-3.8)*(x-3.8)-.10*(y+6.)*(y+6.));
        // The brow sits five rows above the eyes. A furrow draws the inner ends together.
        float ridge = smoothstep(.5, 4., x) * (1. - smoothstep(8., 13., x)) * (1. - smoothstep(.5, 4., abs(y + 23.)));
        float inner = 1. - smoothstep(4., 9., x);
        p.y += ridge * expr.z * (expr.z > 0. ? .0038 : .001 + .002 * inner);
        p.x -= sign(photo.x) * ridge * inner * .0016 * max(-expr.z, 0.);
      }
      // The mouth is far below the eye chart. Reuse its varying only there.
      if (abs(photo.y)<4. && uv.y<.84) eyePlane = vec2(p.x,p.y-jaw.x);
    }
    mat4 m = boneAt(bones.x) * w.x + boneAt(bones.y) * w.y + boneAt(bones.z) * w.z + boneAt(bones.w) * w.w;
    if (kind == ${Kind.Head}.) expressionDelta = mat3(m)*(p-neutral);
    if (kind == ${Kind.Cloth}. && trousers == 0. && gl_VertexID >= ${partOf('torso').at} && gl_VertexID < ${partOf('legR').at}) {
      vec2 lap = texelFetch(uBones,ivec2(${FIRST + EXTRA.orbit},int(who.x)),0).zw;
      // A single skirt spans both legs. Ease the panel over the kneecaps
      // before letting the shins carry the hem; never split at the centre.
      float bend = smoothstep(0.,1.,lap.y)*smoothstep(-.046,.106,lap.x-p.y);
      if (bend > 0.) {
        float right = smoothstep(-.075,.075,p.x);
        mat4 shins = boneAt(${BONES.indexOf('shankL')}.)*(1.-right) + boneAt(${BONES.indexOf('shankR')}.)*right;
        m = m*(1.-bend) + shins*bend*dot(w,vec4(1.));
      }
    }
    at = (m * vec4(p, 1.)).xyz / max(w.x + w.y + w.z + w.w, .01); to = normalize(mat3(m) * (n.xyz * 2. - 1.)); open = n.w;
    if (kind == ${Kind.Cloth}. && gl_VertexID >= ${partOf('torso').at} && gl_VertexID < ${partOf('armR').at} && at.z < -.055 && to.y > .05) {
      float seated = texelFetch(uBones,ivec2(${FIRST + EXTRA.orbit},int(who.x)),0).w;
      if (seated > 0.) open *= 1.-seated*smoothstep(.05,.6,to.y)*max(palmShade(at,boneAt(${BONES.indexOf('gripR')}.)),palmShade(at,boneAt(${BONES.indexOf('gripL')}.)));
    }
  }`

/** Everything on the GPU for one cast: their shapes, their pictures and three versions of the mesh. */
export class Figures {
  readonly patternOffset = FIRST + EXTRA.dyeA
  readonly near: THREE.InstancedMesh; readonly mid: THREE.InstancedMesh; readonly far: THREE.InstancedMesh
  /** Bone matrices and extras, STRIDE texels a row, one row per person in the street */
  readonly bones: Float32Array<ArrayBuffer>
  private boneTex: THREE.DataTexture
  private pos: THREE.DataTexture; private nor: THREE.DataTexture; private wgt: THREE.DataTexture; private hands: THREE.DataTexture
  private pics: Pics
  private uniforms: Record<string, { value: unknown }>

  /** Only after `prepareHands`. max: people at once; bodies: different ones; heads, clothes: pictures; scale: size of the pictures */
  constructor(readonly max: number, readonly bodies: number, heads: number, clothes: number, scale = 1) {
    const H = (handSetSync = handSet())
    this.bones = new Float32Array(STRIDE * 4 * max)
    this.boneTex = new THREE.DataTexture(this.bones, STRIDE, max, THREE.RGBAFormat, THREE.FloatType)
    this.pos = new THREE.DataTexture(new Uint16Array(WIDE * HIGH * bodies * 4), WIDE, HIGH * bodies, THREE.RGBAIntegerFormat, THREE.UnsignedShortType)
    this.pos.internalFormat = 'RGBA16UI'
    this.nor = new THREE.DataTexture(new Uint8Array(WIDE * HIGH * bodies * 4), WIDE, HIGH * bodies)
    this.wgt = new THREE.DataTexture(new Uint8Array(WIDE * HIGH * bodies * 4), WIDE, HIGH * bodies)
    this.hands = new THREE.DataTexture(H.data, HAND_WIDE, H.rows * 2 * POSES, THREE.RGBAFormat, THREE.HalfFloatType)
    this.hands.needsUpdate = true
    this.pics = new Pics(heads, clothes, scale)
    this.uniforms = { uBones: { value: this.boneTex }, uPos: { value: this.pos }, uNor: { value: this.nor }, uWgt: { value: this.wgt }, uHands: { value: this.hands }, ...this.pics.uniforms }
    // The left hand needs its own copy of the points, because it hangs on another bone.
    const total = VERTS + H.count * 2, UV = new Float32Array(total * 2), B = new Float32Array(total * 4), K = new Float32Array(total), C = new Float32Array(total * 2), F = new Float32Array(total * 4)
    UV.set(uvs())
    for (const p of PARTS) for (let i = p.at; i < p.at + p.rows * p.cols; i++) { B.set(bonesAt(p, (i - p.at) % p.cols), i * 4); K[i] = p.kind }
    const hair = PARTS.find((p) => p.kind === Kind.Hair)!
    // Spare card channel: the pinna thins towards its outer rings, then
    // thickens again where the last two rings return to the skull.
    for (const ear of [partOf('earR'), partOf('earL')]) {
      const thin = [.08, .1, .14, .22, .34, .48, .64, .79, .92, 1, .9, .45, 0]
      for (let i = 0; i < ear.rows * ear.cols; i++) C[(ear.at + i) * 2] = thin[Math.floor(i / ear.cols)]
    }
    // The hand photo attribute is free on the head. Keep ears and hair off the lip chart.
    const head = partOf('head')
    for (let r = 0; r < head.rows; r++) for (let c = 0; c < head.cols; c++) F.set(mouthMorph(head.vs[r] * (HEAD_ROWS - 1), c), (head.at + r * head.cols + c) * 4)
    // Carry the matching seat UV across the first few rings of each trouser
    // leg. Both sides of the sewn join shade from exactly the same texel.
    const torso = partOf('torso')
    for (const [side,leg] of [partOf('legR'),partOf('legL')].entries()) {
      for (let c=0;c<leg.cols;c++) {
        const col = trouserColumn(side,c)
        const u = col < 0 ? 320/1024 : UV[2*(torso.at+col)]
        for (let r=0;r<=5;r++) F.set([u,(634-14*r)/640,1-r/5,1],(leg.at+r*leg.cols+c)*4)
      }
    }
    for (let k = 0; k < CARDS; k++) for (let r = 0; r < CARD_ROWS; r++) for (let c = 0; c < 2; c++) C.set([c, (r / (CARD_ROWS - 1)) * 0.998 + k], (hair.at + (k * CARD_ROWS + r) * 2 + c) * 2)
    for (let i = 0; i < H.count * 2; i++) {
      const j = i % H.count, b = BONES.indexOf(i < H.count ? 'gripR' : 'gripL')
      B.set([b, b, b, b], (VERTS + i) * 4); K[VERTS + i] = Kind.Hand
      F.set(H.photo.subarray(j * 4, j * 4 + 4), (VERTS + i) * 4)
      C[(VERTS + i) * 2 + 1] = H.nail[j]
    }
    const ats = { uv: new THREE.BufferAttribute(UV, 2), bones: new THREE.BufferAttribute(B, 4), kind: new THREE.BufferAttribute(K, 1), card: new THREE.BufferAttribute(C, 2), photo: new THREE.BufferAttribute(F, 4), position: new THREE.BufferAttribute(new Float32Array(total * 3), 3) }
    const mat = this.material(H), depth = this.depth(H)
    const make = (level: Level) => {
      const g = new THREE.BufferGeometry(), h = H[level], index = triangles(level)
      for (const [k, a] of Object.entries(ats)) g.setAttribute(k, a)
      g.setAttribute('normal', ats.position)
      g.setAttribute('who', new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage))
      for (let i = 0; i < h.length; i += 3) index.push(VERTS + h[i], VERTS + h[i + 1], VERTS + h[i + 2])
      for (let i = 0; i < h.length; i += 3) index.push(VERTS + H.count + h[i], VERTS + H.count + h[i + 2], VERTS + H.count + h[i + 1])
      g.setIndex(index)
      const m = new THREE.InstancedMesh(g, mat, max)
      m.name = 'people-' + level
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      m.customDepthMaterial = depth
      m.renderOrder = 20 // after the ground, which is painted without looking at depth
      m.castShadow = m.receiveShadow = true
      m.frustumCulled = false
      m.count = 0
      return m
    }
    this.near = make('near'); this.mid = make('mid'); this.far = make('far')
  }

  private skin(s: { vertexShader: string; uniforms: Record<string, unknown> }) {
    Object.assign(s.uniforms, this.uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD().replace('gl_VertexID - ' + VERTS, `(gl_VertexID - ${VERTS}) % ${handSetSync!.count}`))
  }

  private material(_: HandSet) {
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, alphaToCoverage: true })
    m.name = 'people'
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, env, { uHandPhoto: bodyPics.uHand, uSkinScatter: fx.uSkinScatter, uRimStrength: fx.uRimStrength })
      this.skin(s)
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vAt, vCard; varying vec3 vGround, vOut, vHeightGroom, vExpression; varying vec4 vPhoto; varying float vOpen, vThin; flat varying int vKind, vRow;')
        .replace('#include <beginnormal_vertex>', 'vec3 fAt, objectNormal; float fOpen; figure(fAt, objectNormal, fOpen);')
        .replace('#include <begin_vertex>', `vec3 transformed = fAt; vOpen = fOpen;
          mat4 here = modelMatrix * instanceMatrix; vGround = (here * vec4(transformed, 1.)).xyz; vOut = mat3(here) * objectNormal; vHeightGroom = vec3(fAt.y, groom);
          vExpression = mat3(viewMatrix)*mat3(here)*expressionDelta;
          vAt = uv; vCard = kind == ${Kind.Hand}. ? vec2(handSide, card.y) : card;
          if (kind == ${Kind.Head}. || kind == ${Kind.Cloth}.) vCard = skinChart;
          // Back-of-hand photo runs from wrist (y=.21) to fingertips (y~1), even in a fist.
          vThin = kind == ${Kind.Hand}. ? .55 * smoothstep(.5, .94, photo.y) : (kind == ${Kind.Head}. ? card.x : 0.);
          vPhoto = kind == ${Kind.Cloth}. ? photo*trousers : photo;
          if (kind == ${Kind.Head}.) vPhoto.zw = eyePlane;
          vKind = int(kind + .5); vRow = int(who.x);`)
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${LAMP_GLSL}\n${FRAG}`)
        .replace('#include <color_fragment>', COLOR)
        .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${LIGHT}`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          // Skin, tear film and keratin have different normal-incidence reflectance.
          // Share it across analytic lights, rectangular emitters and the environment.
          vec3 f0 = mix(material.specularColor, vec3(.028), pSkin);
          f0 = mix(f0, vec3(.021), pWet);
          f0 = mix(f0, vec3(.046), pHair);
          material.specularColor = material.specularColorBlended = f0;`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse += lampLight(vGround, normalize(vOut) * faceDirection) * BRDF_Lambert(material.diffuseColor);')
        .replace('#include <aomap_fragment>', `
          // The skin charts already contain the creases and cavities. Let bounced
          // light wrap across these features instead of applying their full
          // geometric occlusion a second time. No fill without incident light.
          float tissue = max(pSkin, pOrbit * .65) * min(1., uSkinScatter);
          float ambient = mix(pOpen, sqrt(max(pOpen, 0.)), .76 * tissue);
          reflectedLight.indirectDiffuse *= ambient;
          reflectedLight.indirectSpecular *= pOpen * pOpen * pGloss;
          #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_PMREM)
            if (tissue > 0.) {
              vec3 bounce = getIBLIrradiance(normalize(pBroad + .65 * geometryViewDir));
              vec3 wrapLight = max(bounce - irradiance * .52, vec3(0.));
              reflectedLight.indirectDiffuse += BRDF_Lambert(material.diffuseContribution) * wrapLight
                * vec3(.34,.30,.27) * tissue * ambient;
            }
          #endif
          // Reserve the surface reflection on entry and exit. Environment
          // diffuse already accounts for reflection in the scattering integral.
          reflectedLight.directDiffuse *= mix(1., pOpen, .45) * (1. - .055 * pSkin);
          reflectedLight.indirectSpecular += pCatch * pOpen * irradiance * RECIPROCAL_PI;
          if (pNap > 0.) {
            // Same fibre width as the direct lobe. Return only light received
            // by the fabric and reserve it from the underlying diffuse layer.
            float sheen = IBLSheenBRDF(geometryNormal, geometryViewDir, .7071);
            float under = 1. - max3(pSheen) * sheen;
            reflectedLight.directDiffuse *= under;
            reflectedLight.indirectDiffuse *= under;
            reflectedLight.indirectSpecular += pSheen * sheen * pOpen * irradiance * RECIPROCAL_PI;
          }`)
        .replace('#include <emissivemap_fragment>', '')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pRough;')
        .replace('#include <normal_fragment_maps>', NORMAL)
    }
    m.customProgramCacheKey = () => 'people'
    return m
  }
  private depth(_: HandSet) {
    const m = new THREE.MeshDepthMaterial()
    m.onBeforeCompile = (s) => {
      this.skin(s)
      // Locks of hair are too fine for the shadow map; the head below them casts the shadow.
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed, fTo; float fOpen; figure(transformed, fTo, fOpen); if (kind == ${Kind.Hair}.) transformed = vec3(0.);`)
    }
    m.customProgramCacheKey = () => 'people-depth'
    return m
  }

  /** Put a body into a place of the table. */
  setBody(l: number, b: Dyed) {
    const s = shape(b), P = this.pos.image.data as Uint16Array, N = this.nor.image.data as Uint8Array, W = this.wgt.image.data as Uint8Array, from = l * WIDE * HIGH
    const groom = scalpFinish(b)
    const garment = (b.zip ? 1 : 0) | (b.trainers ? 2 : 0) | (b.skirt ? 0 : 4)
    for (let i = 0; i < VERTS; i++) {
      const o = (from + i) * 4
      for (let k = 0; k < 3; k++) { P[o + k] = Math.round(((s.position[i * 3 + k] - LOW[k]) / SPAN) * 65535); N[o + k] = Math.round((s.normal[i * 3 + k] * 0.5 + 0.5) * 255) }
      P[o + 3] = groom
      N[o + 3] = Math.round(Math.max(0, Math.min(1, s.open[i])) * 255)
      for (let k = 0; k < 4; k++) W[o + k] = Math.round(s.weight[i * 4 + k] * 255)
    }
    for (const part of PARTS) if (part.kind === Kind.Cloth || part.kind === Kind.Shoe) {
      for (let i = part.at; i < part.at + part.rows * part.cols; i++) P[4 * (from + i) + 3] = garment
    }
    this.pos.needsUpdate = this.nor.needsUpdate = this.wgt.needsUpdate = true
  }
  /** Paint pictures into their layers. */
  async load(gl: THREE.WebGLRenderer, heads: string[], clothes: string[], wanted = () => true) { await this.pics.load(gl, heads, clothes, image, wanted) }

  /** Send this frame's bones and placements. */
  flush() {
    this.boneTex.needsUpdate = true
    for (const m of [this.near, this.mid, this.far]) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.who.needsUpdate = true; m.visible = m.count > 0 }
  }
  /** Bytes on the graphics card, pictures with their smaller copies. */
  get bytes() { return this.pics.bytes + WIDE * HIGH * this.bodies * 16 + this.bones.byteLength + (this.hands.image.data as Uint16Array).byteLength }
  dispose() { for (const m of [this.near, this.mid, this.far]) { m.geometry.dispose(); m.dispose() } this.near.customDepthMaterial?.dispose(); (this.near.material as THREE.Material).dispose(); for (const t of [this.boneTex, this.pos, this.nor, this.wgt, this.hands]) t.dispose(); this.pics.dispose() }
}

const FRAG = /* glsl */ `
  ${LID_ARC}
  uniform float uSkinScatter, uWetness;
  uniform vec3 uSunDir;
  varying float vThin;
  uniform sampler2D uPores, uIris;
  uniform highp sampler2D uBones; uniform highp sampler2DArray uHeadY, uHeadC, uClothY, uClothC, uHandPhoto;
  varying vec2 vAt, vCard; varying vec3 vGround, vOut, vHeightGroom, vExpression; varying vec4 vPhoto; varying float vOpen; flat varying int vKind, vRow;
  /** Set once per pixel: roughness, openness to the sky, share of skin, relief height scale, wetness of the eye, where to read the picture */
  float pRough, pOpen, pSkin, pAmp, pWet, pGloss; vec2 pAt; float pLayer, pPore, pOrbit;
  float pCatch, pLidHeight, pLip, pHair, pNap; vec2 pWeave;
  vec3 pBroad, pCornea, pStrand, pSheen;
  float poreWeight(vec2 dx, vec2 dy) {
    return 1. - smoothstep(.00027, .0011, max(length(dx), length(dy)));
  }
  float skinGrain(vec2 p, vec2 dx, vec2 dy) {
    float visibility = poreWeight(dx,dy);
    if (visibility <= 0.) return 0.;
    return visibility * (textureGrad(uPores,p*20.,dx*21.,dy*21.).r-.5);
  }
${PORTRAIT_RELIEF}
${TEXTILE}
  float bell(float d, float width) { float x = d / width; return exp(-x*x); }
  // The hand array's third layer holds a calibrated 110 mm patch of skin.
  // Keep the gradients unwrapped at tile boundaries, with no extra sampler.
  vec3 skinTint(vec2 p, vec2 dx, vec2 dy) {
    vec3 albedo = textureGrad(uHandPhoto, vec3(fract(p/.11),2.),dx/.11,dy/.11).rgb;
    vec3 detail = albedo / vec3(.56556,.24810,.10781) - 1.;
    float luminance = dot(detail,vec3(.39,.55,.06));
    return clamp(mix(vec3(luminance),detail,vec3(.53,.43,.2)),-.62,.65);
  }
  vec4 about(int k) { return texelFetch(uBones, ivec2(${FIRST} + k, vRow), 0); }
  vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
  /** Brightness is kept in full size, colour in half */
  vec3 unmix(float y, vec2 c) { c = (c - .50196) * 2.; float t = y - c.y * .5, g = c.y + t, b = t - c.x * .5; return lin(clamp(vec3(b + c.x, g, b), 0., 1.)); }
  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + 1.), f.x), f.y); }
  // Centred grain in the material's chart. Let unresolved detail average back to zero.
  float grain(vec2 p) {
    vec2 span = fwidth(p);
    return (soft(p) - .5) * (1. - smoothstep(.32, .95, max(span.x, span.y)));
  }
  /** Stripe of width w (share of a period) round 0, softened by the size of a pixel */
  float band(float x, float w) { float d = abs(fract(x + .5) - .5), e = fwidth(x) * .75 + .02; return (1. - smoothstep(w * .5 - e, w * .5 + e, d)) * (1. - smoothstep(.35, .9, fwidth(x))) + w * smoothstep(.35, .9, fwidth(x)); }
  /** Woven and printed patterns, multiplied onto cloth. p in metres. Whole part: which one, fraction: its size. */
  vec3 pattern(float id, vec2 p) {
    int n = int(id); float s = mix(.6, 1.5, fract(id)); if (n == 0) return vec3(1.);
    p /= s;
    if (n == 1) return vec3(mix(1., .62, band(p.x / .016, .3)));                                                     // narrow stripes
    if (n == 2) { float a = band(p.x / .022, .5), b = band(p.y / .022, .5); return vec3(1. - .3 * a - .3 * b); }         // gingham
    if (n == 3) { float a = band(p.x / .075, .42), b = band(p.y / .075, .42), c = band(p.x / .075 + .5, .05), d = band(p.y / .075 + .5, .05); return mix(vec3(1.), vec3(.28, .26, .3), (a + b) * .45) + vec3(.55, .5, .38) * max(c, d); } // plaid
    if (n == 4) return vec3(mix(1., .35, band(p.y / .034, .5)));                                                     // sailor stripes
    if (n == 5) { vec2 q = p / .055; q.x += .5 * mod(floor(q.y), 2.); vec2 i = floor(q), f = fract(q) - .5; float a = atan(f.y, f.x), r = length(f) * (1.35 - .35 * cos(a * 5. + hash2(i) * 6.)); float e = fwidth(q.x) + .02; return mix(vec3(1.), vec3(2.6, 2.4, 1.9), (1. - smoothstep(.26 - e, .26 + e, r)) * smoothstep(.07 - e, .07 + e, length(f)) * (1. - smoothstep(.5, 1.5, e * 8.))); } // printed flowers
    if (n == 6) { vec2 q = p / .028; q.x += .5 * mod(floor(q.y), 2.); float e = fwidth(q.x) + .04; return mix(vec3(1.), vec3(2.4), 1. - smoothstep(.16 - e, .16 + e, length(fract(q) - .5))); } // dots
    if (n == 7) return vec3(.82 + .36 * soft(p * 420.) * (1. - smoothstep(.3, 1., fwidth(p.x) * 420.)) + .18 * smoothstep(.3, 1., fwidth(p.x) * 420.)); // melange
    if (n == 8) { float a = .5 + .5 * sin(p.x * 900.), b = .5 + .5 * sin(p.y * 640. + abs(sin(p.x * 450.)) * 3.); return vec3(1. - .28 * a * b * (1. - smoothstep(.4, 1.6, fwidth(p.x) * 900.))); } // knit
    if (n == 9) { float y = p.y / .11; return mix(vec3(1.), vec3(1.9, 1.5, .7), band(y, .1) + .6 * band(y + .13, .04)); } // borders
    return vec3(1.);
  }
  vec3 headPic(vec2 at, out vec4 c) { c = texture(uHeadC, vec3(at, pLayer)); return unmix(texture(uHeadY, vec3(at, pLayer)).r, c.xy); }
  bool paleCurls() { return distance(vHeightGroom.yz,${CURL_GROOM}) < .001; }
  vec3 clothPic(vec2 at, out vec4 c) { c = texture(uClothC, vec3(at, pLayer)); return unmix(texture(uClothY, vec3(at, pLayer)).r, c.xy); }`

const COLOR = /* glsl */ `
  pRough = .9; pOpen = vOpen; pSkin = 0.; pAmp = 0.; pWet = 0.; pGloss = .5; pAt = vAt;
  pLip = pHair = pNap = 0.; pCornea = pStrand = pSheen = vec3(0.);
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec2 texDx = dFdx(vAt), texDy = dFdy(vAt);
  vec2 cardDx = dFdx(vCard), cardDy = dFdy(vCard);
  vec4 aWho = about(${EXTRA.who});
  // Fade in and out grain by grain, so nobody pops into view.
  if (aWho.y < .999 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) > aWho.y) discard;
  float cover = 1.; pPore = 0.; pOrbit = 0.; pCatch = 0.; pLidHeight = 0.; pWeave = vec2(0.);
  if (vKind == ${Kind.Head} || vKind == ${Kind.Hair}) {
    pLayer = aWho.x; vec4 c;
    if (vKind == ${Kind.Hair}) {
      // Separate each tapered lock into a few near-parallel strands. At
      // distance integrate them to the coverage of the whole clump.
      float k = floor(vCard.y), t = fract(vCard.y);
      float h1 = hash(k), h2 = hash(k * 7.);
      float hairs = vCard.x*(2.+floor(h2*2.))+.19*sin(5.*t+k);
      float density = band(hairs,.5);
      cover = (1. - smoothstep(.14, .5, abs(vCard.x - .5))) * (1. - smoothstep(.46, 1., t)) * (.18+.74*density);
      diffuseColor.rgb = headPic(pAt, c) * (.73 + .33*h1 + .21*density);
      // Some parting texels straddle exposed skin. Never extend a skin
      // sample into a long orange fibre; the pale curls have their own mask.
      if (!paleCurls()) {
        float base = dot(diffuseColor.rgb,vec3(.3,.6,.1));
        cover *= (1.-smoothstep(.085,.245,c.z))*(1.-smoothstep(.115,.23,base));
      }
      vec3 dye = about(${EXTRA.hair}).rgb; diffuseColor.rgb *= dye / (1. + max(0., max(dye.r, max(dye.g, dye.b)) - 1.) * dot(diffuseColor.rgb, vec3(.3, .6, .1)) * 2.2);
      pRough = .5 + .16 * h2; pGloss = .32; pOpen *= .78 + .22 * h2;
      pHair = .82 * (1. - smoothstep(.44, 1.1, abs(cardDx.x) + abs(cardDy.x)));
    } else {
      vec4 e = about(${EXTRA.eye}), f = about(${EXTRA.face}), h = about(${EXTRA.hair}), expr = about(${EXTRA.mouth});
      // Measure the globe in the rest plane. Chart spacing varies with the
      // overlying lids and can shear a circular pupil into a diagonal slit.
      vec2 q = vPhoto.zw; float side = sign(vAt.x - .5);
      // The seam stretches as the jaw drops. Pull the photographed lips back
      // to the rim and shade the newly exposed area in the same grid space.
      float speech = expr.x, cavity = 0., lipY = vPhoto.y; vec3 inside = vec3(0.);
      float mouthEdge = clamp(.55 * fwidth(vPhoto.y), .06, 1.);
      float mouthPixel = max(length(dFdx(q)),length(dFdy(q)));
      if (speech > 0. && vAt.y < .84 && abs(vPhoto.x) < 6. && abs(vPhoto.y) < 2.7) {
        float shape = about(${EXTRA.fixation}).y, purse = max(shape, 0.);
        float x = vPhoto.x / (6. - .95 * purse), y = vPhoto.y, span = max(0., 1. - x * x);
        float joy = max(0.,expr.y);
        // A taut lower lip spreads the opening towards the premolars.
        // Preserve the smaller rounded aperture of pursed speech.
        float tension = joy * (1.-purse) * about(${EXTRA.smile}).w;
        float gap = (.71 + .09 * shape - .17*tension + .104*joy*(1.-purse)) * speech * span * (1.+(.6+1.2*tension)*x*x), edge = mouthEdge;
        cavity = (1. - smoothstep(gap - edge, gap + edge, abs(y))) * smoothstep(0., edge, gap);
        // The lower rim rolls inward as the cheeks stretch it. Compress its
        // chart near the rim, releasing the correction before the chin.
        float roll = y > 0. ? .8-.6*joy : .8;
        lipY -= sign(y) * min(abs(y), gap * roll) * (1. - smoothstep(.7, 2.7, abs(y)));
        pAt.y += (lipY - y) * ${(partOf('head').chart[3] - 2 * GUTTER) / ((HEAD_ROWS - 1) * PICS.head[1])};
        if (cavity > 0.) {
          float depth = y / max(.05, gap);
          float tongue = smoothstep(.14, .78, depth - .48*x*x) * span * (1. - .48*purse);
          inside = mix(vec3(.022, .004, .006), vec3(.128, .027, .031), tongue);
          vec4 jaw = about(${EXTRA.jaw});
          vec2 dental = vec2(.5+q.x/jaw.y,.72-(q.y+jaw.z)/.014);
          // Padded sRGB strips in the head's auxiliary channel. Filter by
          // screen footprint, without using derivatives inside the aperture.
          vec2 uv = (vec2(32.,184.)+vec2(256.,96.)*clamp(dental,0.,1.))/640.;
          float level = clamp(log2(max(.00016,mouthPixel)/.00020),0.,4.);
          vec3 enamel = lin(vec3(textureLod(uHeadC,vec3(uv,pLayer),level).w,
            textureLod(uHeadC,vec3(uv+vec2(0.,.225),pLayer),level).w,
            textureLod(uHeadC,vec3(uv+vec2(0.,.45),pLayer),level).w));
          float reveal = smoothstep(.035,.24,gap)*(1.-.85*purse);
          float light = .68+.57*smoothstep(-.06,.32,y+gap);
          // A shallow roll of wet enamel above the translucent cutting edge.
          // Keep the glints in the dental chart as the upper lip moves.
          float shine = bell(dental.y-.49+.45*(dental.x-.5)*(dental.x-.5),.09);
          enamel *= vec3(1.,.988,.985) * (1.+.17*shine);
          inside = mix(inside,max(inside,enamel*light),reveal);
          inside *= (.52 + .48*span) * (1. - .34*smoothstep(.72, 1., abs(depth)));
        }
      }
      diffuseColor.rgb = headPic(pAt, c);
      float hairy = 1. - smoothstep(.12, .36, c.z);
      // Reconstruct the complete palpebral opening, including the closed lid.
      // Using a continuous skin field means no lash or iris texel travels with it.
      float aa = clamp(.42 * length(fwidth(q)), .00012, .002);
      vec2 qx = dFdx(q), qy = dFdy(q);
      if (e.x >= 0. && vPhoto.y < -9. && abs(q.x) < .023 && abs(q.y) < .014 && abs(vAt.x-.5) < .265 && vAt.y < .84) {
        vec4 lids = about(${EXTRA.lids}) * .001, optics = about(${EXTRA.iris});
        float variation = hash(e.x * 813. + side) - .5;
        float w = q.x / (lids.x*.96);
        float nearTarget = about(${EXTRA.fixation}).x;
        vec4 arc = about(${EXTRA.arc});
        vec4 margins = lidArc(w,lids,optics,arc.xy,f,expr,nearTarget,side);
        float top = margins.x, bottom = margins.y, neutral = margins.z, arch = margins.w;
        float down = max(0., -f.w);
        float outer = 1. - smoothstep(.91, 1.04, abs(w));
        float a = top - q.y, b = q.y - bottom;
        // Integrate both margins across the pixel. Their coverage cancels at closure.
        float edge = 1.17*aa + .00049;
        pWet = max(0., smoothstep(-edge, edge, a) - smoothstep(-edge, edge, -b)) * outer;
        // Keep the original tear trough, fold, freckles, makeup and smile
        // lines. Replace only the old iris and lash bed under the moving lid.
        float upperBed = max(max(top, neutral), .0033 + .002*arch) + .0021*f.y;
        float bed = max(q.y - upperBed, -q.y - lids.z);
        pOrbit = (1. - smoothstep(.0018, .0056, bed)) * (1. - smoothstep(.98, 1.31, abs(w)));
        vec2 center = vec2(.5 + side * e.x, e.y);
        vec3 sampleAt = vec3(center + vec2(.86*side*q.x,.0095 + .18*q.y)/e.zw,pLayer);
        vec3 lidSkin = unmix(textureLod(uHeadY,sampleAt,2.).r, textureLod(uHeadC,sampleAt,1.).xy);
        float crease = q.y - mix(neutral + optics.x*.001*(.51 + .49*arch), bottom + .002 + .0041*arch, f.y);
        float fold = bell(crease, .00087 + .0005*f.y + .3*aa) * outer * (1. - .89*f.y);
        float roll = bell(a + .00165, .0014 + .0011*f.y) * outer;
        float rim = bell(b + .00075, .0008 + .32*aa) * outer;
        pLidHeight = .00034*roll + .00021*rim - .0002*fold;
        // The two strips for each eye run from the nasal to the outer corner,
        // away from the aperture. Sample the live margins even during a blink.
        // Use the rest-space footprint across the two strip boundaries.
        float level = clamp(log2(max(.00016,aa*1.9)/.00016),0.,4.);
        float col = .15 * (clamp(w,-.99,.99) + 1.) + (side < 0. ? 0. : .3);
        // Both strips begin at the lashes, with the crease above the upper
        // lash by a different distance for each eye. 640 chart rows per UV.
        float row = side < 0. ? arc.z : arc.w;
        float reach = clamp(-a / (.001*optics.x + .00054 + f.y*.003),0.,2.);
        float upper = textureLod(uHeadC,vec3(col,clamp((1.5+reach*(row-1.5))/640.,.002,.097),pLayer),level).w - .50196;
        float lower = textureLod(uHeadC,vec3(col,.1+clamp(.003-b*9.5,.002,.097),pLayer),level).w - .50196;
        float margin = (upper * (1.-.84*f.y)*smoothstep(-aa,aa,-a) + lower*smoothstep(-aa,aa,-b)) * outer;
        pLidHeight += .00023 * margin;
        // A soft lash line with uneven tapered groups, rotating down as the eye shuts.
        float fringe = f.y < .5 ? -a : a;
        float strand = (q.x - (.39 + .64*w + 135.*fringe)*fringe) * 930. + variation + 1.22*soft(vec2(q.x*620.,side));
        float randomness = hash(floor(strand) + side*8.);
        float lengthMask = 1. - smoothstep(.0007, .0015 + .0021*randomness, abs(fringe));
        float hairs = bell(fract(strand) - .5, .095 + aa*340.) * lengthMask * smoothstep(-aa, aa, fringe) * abs(1. - 2.*f.y);
        float lash = (.88*bell(a + .00024, .00078 + aa*.65) + (.29+.34*randomness)*hairs*(1. - smoothstep(.0002,.00058,aa))) * outer * smoothstep(-1.,-.42,w);
        vec3 skin = lidSkin * vec3(1.,.93,.91) * (1. - .46*fold - .23*rim + .25*roll - .21*bell(a,.0024)*outer);
        skin *= 1. + clamp(1.45*margin,-.54,.23);
        // Retain each chart's tear trough and lid fold above the moving
        // aperture. Only sample outside the original eye during closure.
        // Blend the skin outside the moving rim by distance to the lid,
        // including the corners. A horizontal cutoff erases the tear trough.
        float beyond = smoothstep(.0012,.0048,max(-a,-b)) * (1.-.86*f.y);
        // Blend back into the photographed skin before the lateral edge of
        // the eye patch. Keep the corner and closing lid fully occluding.
        float temple = smoothstep(.91,1.22,w)*smoothstep(.0008,.0031,abs(q.y-bottom));
        skin = mix(skin,diffuseColor.rgb,max(.58*beyond,temple));
        // The wet lower edge has a narrow pink shelf and a shadow beneath it.
        float shelf = bell(b+.00043, .00056 + .4*aa)*outer*(1.-f.y)*arch;
        skin = mix(skin,lidSkin*vec3(1.43,.88,.86), .85*shelf);
        skin = mix(skin, lidSkin * vec3(.06,.029,.022), min(.96,lash));
        diffuseColor.rgb = mix(diffuseColor.rgb, skin, pOrbit);
        hairy *= 1. - pOrbit; c.z = mix(c.z, .5, pOrbit);
        // q.x is measured outwards from the bridge on both sides. A near
        // fixation therefore pulls both pupils in the same chart direction.
        vec2 pEye = q - vec2(side * f.z * .0044 - .0032 * nearTarget, f.w * .0031 - .00155*down) - vec2(-.00072,.00025);
        float radius = length(pEye), irisRadius = optics.y*.00097, r = radius / irisRadius;
        float pupil = .31 + .044*optics.w + .04*down;
        float radial = r < pupil ? .30/pupil : (.30 + .70*(r-pupil)/(1.-pupil)) / max(r,.001);
        vec2 orient = vec2(side, 1.) * (.5 / irisRadius);
        // Dilation compresses the texture radially in the stroma, while
        // tangential detail follows the local ratio of the two radii.
        vec2 ray = pEye / max(radius, .00001);
        float stretch = (r < pupil ? 0. : .70 / (1. - pupil) - radial);
        vec3 iris = textureGrad(uIris, .5 + pEye * radial * orient,
          (radial * qx + stretch * dot(qx, ray) * ray) * orient,
          (radial * qy + stretch * dot(qy, ray) * ray) * orient).rgb;
        // The source disc is amber. Extract only its radial fibre contrast
        // before tinting it; multiplying its RGB would mute cool irides.
        vec4 dye = about(${EXTRA.stroma});
        float fibres = dot(iris, vec3(.28,.57,.15));
        float inner = dye.w * (1.-smoothstep(pupil+.035,.74,r));
        iris = fibres * dye.rgb * vec3(1.+inner, 1.-.24*inner, 1.-.63*inner);
        // Let light through the lower stroma, retaining the dark pupil and
        // a narrow limbal ring just inside the chart's original radius.
        float stroma = smoothstep(pupil-.03,pupil+.11,r);
        iris *= .77 + stroma * (.18 + .36*smoothstep(-.002,.0035,-pEye.y));
        iris *= 1. - .53*smoothstep(.79,.96,r);
        // A thin veil of reflected light keeps the darkest pupils and
        // stroma distinct. Let the whites take on colour near each corner.
        iris += vec3(.0026,.0032,.0042) * (1.-smoothstep(.75,1.,r));
        vec3 white = mix(vec3(.34,.32,.308), vec3(.15,.089,.079), smoothstep(.31,.98,abs(w)));
        // A faint capillary bed in the sclera, registered to the rotating globe.
        float vessels = soft(pEye*vec2(294.,1790.)+variation) - .5;
        white *= 1. + vec3(.04,-.12,-.14)*vessels*smoothstep(.43,1.,abs(w))*(1.-smoothstep(.00017,.00054,aa));
        // The translucent sclera picks up a little of the dark limbus.
        white *= .88 + .12*smoothstep(0.,.0022,radius-irisRadius);
        float duct = 1. - smoothstep(-.83,-.59,w + b*18.);
        white *= 1.-.24*smoothstep(.24,1.,abs(w));
        white = mix(white, mix(lidSkin,vec3(.39,.15,.13),.44) * vec3(1.07,.68,.67), duct);
        float limbus = .00052 + aa;
        vec3 eyeColor = mix(iris, white, smoothstep(irisRadius-limbus,irisRadius+limbus,radius));
        // The socket already shades the globe. Confine contact shadows to
        // the lid edges so the sclera stays legible in a narrow aperture.
        eyeColor *= (.27 + .73*smoothstep(-.00035,.0036,a)) * (.52 + .48*smoothstep(-.0002,.0019,b));
        // Shared upper light reflected by the two corneas. The tear film along
        // the lower lid catches a narrower glint. Both vanish behind the lids.
        vec3 V = normalize(vViewPosition);
        float handed = sign(qx.x*qy.y-qx.y*qy.x);
        vec3 baseX = (sx*qy.y-sy*qx.y)*side*handed, baseY = (sy*qx.x-sx*qy.x)*handed;
        // Use the smooth socket normal so the reflection can cross mesh edges.
        vec3 socket = normalize(vNormal);
        baseX -= socket*dot(socket,baseX);
        baseY -= socket*dot(socket,baseY);
        vec3 tangent = baseX / max(length(baseX),1.e-12);
        vec3 up = baseY / max(length(baseY),1.e-12);
        // The centre of corneal curvature travels less than the iris as the
        // eye rotates. Both key glints and reflected sky use the same frame.
        vec2 dome = vec2(side,1.) * mix(pEye,q,.32);
        pCornea = (tangent * dome.x + up * dome.y) * (44. * inversesqrt(1. + .74*r*r));
        vec3 key = mat3(viewMatrix) * uSunDir;
        vec2 glint = dome
          - vec2(.0031*dot(key,tangent) + .0013*dot(V,tangent), .00065 + .00185*dot(key,up) + .001*dot(V,up));
        // Broad sky reflection over the pupil, broken by the upper lashes.
        float window = bell(length(glint*vec2(.34,1.)),.00083 + .14*aa);
        float skyline = .94 + .06 * cos((glint.x+.32*glint.y)*7980.) * (1.-smoothstep(.00012,.00034,aa));
        float catchWidth = length(vec2(.00049,.72*aa));
        // Conserve the area of the point reflection and the width of the tear line as they blur.
        float catchScale = .00049 / catchWidth;
        float strip = length((glint+vec2(.0013,-.00024))*vec2(.44,1.));
        pCatch = pWet * smoothstep(0.,.0016,a) * (1.-.41*down) * (1.36*catchScale*catchScale*bell(length(glint),catchWidth)
          + .29*catchScale*bell(strip,catchWidth*.72) + .084*skyline*window + (.31+.48*duct)*bell(b-.00029,.00025+aa)*arch*(.00025/(.00025+aa)));
        pCatch += shelf * .032 * (.00032 / (.00032+aa));
        diffuseColor.rgb = mix(diffuseColor.rgb, eyeColor, pWet);
      }
      if (vAt.y < .845 || vAt.x > .13) {
        // Fair hair out of a dark picture: the shine must not go up with the rest.
        float most = max(h.r, max(h.g, h.b)), l = dot(diffuseColor.rgb, vec3(.3, .6, .1)); diffuseColor.rgb *= mix(vec3(1.), h.rgb / (1. + max(0., most - 1.) * l * 2.2), hairy);
      }
      pSkin = smoothstep(.2, .42, c.z) * (1. - pWet);
      diffuseColor.rgb *= mix(vec3(1.), pow(vec3(1. + aWho.w), vec3(.8, 1., 1.15)), pSkin);
      float tZone = bell(vPhoto.x, 3.5) * bell(vPhoto.y + 11., 11.);
      // Physical footprint in the unposed chart. Fade subpixel pores into
      // the wider oil lobe instead of making them sparkle at grazing angles.
      vec2 poreDx = texDx * e.zw, poreDy = texDy * e.zw;
      float poreDetail = poreWeight(poreDx, poreDy);
      float pore = skinGrain(vAt * e.zw, poreDx, poreDy);
      pPore = pore * (.88 + .25*tZone - .43*pOrbit);
      diffuseColor.rgb *= 1. + vec3(.22,.31,.35) * pPore * pSkin;
      // Vary blood tone and oil film independently on the cheeks and brow.
      // Centre both variations on the photographed complexion and filter
      // them in the rest chart so small details fall away with distance.
      // The measured chart scale follows the face even when a recast puts
      // its photograph in a different array layer.
      vec2 dermis = vCard + e.zw;
      float patchiness = grain(vCard * 84.) * (1. - pOrbit);
      // vPhoto.zw changes coordinate systems at the mouth; vCard.y always
      // holds rest height. Keep the blush continuous across that transition.
      float orbitY = vCard.y - about(${EXTRA.orbit}).y;
      // The lower lid bunches against the rising cheek. Carry the fold
      // around the corner of the eye instead of across the whole cheek.
      if (expr.y > 0. && vAt.y < .84 && e.x >= 0.) {
        float x = abs(vPhoto.x), y = vPhoto.y;
        float smile = expr.y*(.72+.28*expr.x)*pSkin;
        float under = orbitY+.0095-.00038*(x-8.)*(x-8.);
        float pad = bell(x-8.4,3.8)*(1.-pOrbit);
        float crease = bell(under,.00083+.27*aa)*pad;
        float roll = bell(under+.0021,.0027)*pad;
        float tail = (x-10.)*.0015;
        float pinch = bell(x-11.9,1.74)*smoothstep(10.,11.1,x)*(1.-pOrbit);
        float lines = pinch*(bell(orbitY+.0024+tail,.00054+.29*aa) + .65*bell(orbitY+.002-.31*tail,.00048+.32*aa));
        // The nasolabial fold originates alongside the nostril, rounds
        // the corner and fades into the lower cheek before the chin.
        float corner = about(${EXTRA.rim}).x;
        float d = x - mix(4.5,corner+1.,smoothstep(-7.3,.5,y)) + .15*max(0.,y);
        float arc = bell(y+2.6,4.4)*smoothstep(-7.8,-5.7,y)*(1.-smoothstep(.6,3.4,y));
        float furrow = arc*bell(d,.42+.42*mouthEdge);
        float cushion = arc*bell(d-1.36,1.48);
        diffuseColor.rgb *= 1.+smile*(.12*roll-.28*crease-.24*lines-.29*furrow+.115*cushion);
        pLidHeight += smile*(.00021*roll-.00017*crease-.00013*lines-.00023*furrow+.00031*cushion);
      }
      float cheek = bell(abs(vPhoto.x)-8., 4.6) * bell(orbitY+.022, .017);
      float brow = bell(vPhoto.x, 9.) * bell(orbitY-.036, .018);
      float exposedSkin = (cheek + brow) * (1. - pOrbit);
      float flush = (.65*patchiness + grain(dermis * 263.) + .3 + .28*max(expr.y,0.)) * exposedSkin;
      diffuseColor.rgb *= 1. + vec3(.063,-.043,-.063) * flush * pSkin;
      float film = exposedSkin * (.027 + .105*grain(dermis * 154.));
      vec3 pigment = skinTint(dermis + .17*vAt*e.zw,cardDx+.17*poreDx,cardDy+.17*poreDy);
      diffuseColor.rgb *= 1. + (.44+.24*exposedSkin)*pigment*pSkin*(1.-pOrbit);
      diffuseColor.rgb *= 1. - .085*pSkin;
      pRough = mix(.7, clamp(.61 - .105*tZone - .22*pPore + .10*patchiness - film, .45, .74) + .018*(1.-poreDetail), pSkin);
      pRough = mix(pRough, mix(.34, .255, poreDetail), pWet);
      pGloss = mix(mix(.4, .76, pSkin), .32, pWet);
      // Keep the new strand response on the coiffure and the separate bun
      // or tail island. The hair dye mask also contains facial landmarks.
      float knot = step(.85, vAt.y) * step(.13, vAt.x);
      float scalp = max(1. - smoothstep(.135, .215, vAt.y), smoothstep(.215, .315, abs(vAt.x - .5)));
      // Most beard shadow is soft. Reserve individual hairs for the upper
      // lip and jaw where the source alpha identified growing facial hair.
      float beard = hairy * (1.-scalp)*smoothstep(.516,.558,vAt.y)*(1.-smoothstep(.692,.74,vAt.y));
      vec2 whisker = vec2(abs(vAt.x-.5),vAt.y);
      whisker.x += .46*(whisker.y-.6)*(1.-smoothstep(.58,.65,vAt.y));
      whisker.x += .004*soft(vAt*vec2(48.,27.));
      float bristles = grain(whisker*vec2(645.,96.))+.51*grain(whisker*vec2(332.,81.));
      diffuseColor.rgb *= 1.+.88*beard*bristles;
      pHair = hairy * (1. - pSkin) * max(.9 * knot, sqrt(vHeightGroom.z) * scalp * (1. - step(.845, vAt.y)));
      // White curls carry little dye. Match the shape of the undyed part
      // used for the card roots and keep the temples clear of the spectacles.
      float grey = paleCurls() ? 1.-step(.845,vAt.y) : 0.;
      float part = .139 + .214*smoothstep(.19,.28,abs(vAt.x-.5)) + .16*smoothstep(.30,.41,abs(vAt.x-.5));
      float white = grey*(1.-smoothstep(part-.018,part+.012,vAt.y));
      pHair = max(pHair,.72*white);
      pSkin *= 1.-white;
      float swept = vHeightGroom.y * (1.-smoothstep(.08,.24,vAt.y));
      vec2 lockUV = mix(vAt.xy,vAt.yx,max(knot,swept));
      lockUV.x += .006*soft(lockUV*vec2(27.,9.)) + knot*.003*sin(24.*lockUV.y+42.*lockUV.x);
      float fibres = grain(lockUV*vec2(690.,37.)) + .37*grain(lockUV*vec2(190.,12.));
      float locks = grain(lockUV*vec2(1800.,13.)) + .65*grain(lockUV*vec2(433.,4.));
      diffuseColor.rgb *= 1. + pHair*(.81*fibres + knot*(.59*locks+.13) - .16);
      pRough = mix(pRough, .535 + .11 * patchiness, pHair);
      pGloss = mix(pGloss, .33, pHair);
      if (h.w < -.5) pNap = hairy * (1. - pSkin);
      if (e.x < 0. && vPhoto.y < -9. && abs(q.y) < .02 && vAt.y < .84) {
        // Keep the underlying eyeball's bulge from catching two identical
        // bright reflections in the photographed sunglasses.
        float lens = 1. - smoothstep(.72, 1., length(vec2((abs(vAt.x-.5)+e.x)*e.z/.028, q.y/.020)));
        pGloss = mix(pGloss, .09, lens); pRough = mix(pRough, .62, lens);
      }
      pAmp = mix(.0013, .00034, pSkin) * (1. - pWet) * (1. - pOrbit);
      diffuseColor.rgb = mix(diffuseColor.rgb, inside, cavity);
      pSkin *= 1. - cavity; pAmp *= 1. - cavity; pGloss *= 1. - cavity; pOpen *= 1. - .45 * cavity;
${LIPS}
    }
  } else if (vKind == ${Kind.Cloth} || vKind == ${Kind.Shoe}) {
    pLayer = aWho.z; vec4 c; diffuseColor.rgb = clothPic(vAt, c);
    if (vKind == ${Kind.Cloth}) {
      if (vPhoto.z > 0.) {
        vec4 seat;
        vec3 panel = clothPic(vPhoto.xy,seat);
        float joinWeight = smoothstep(0.,1.,vPhoto.z);
        diffuseColor.rgb = mix(diffuseColor.rgb,panel,joinWeight);
        c.z = mix(c.z,seat.z,joinWeight);
      }
      // Smooth the half-resolution skin matte in atlas space without blurring the weave or dye.
      vec2 d = .68 / vec2(textureSize(uClothC, 0).xy);
      vec2 t = vec2(d.x, -d.y);
      c.w = .2 * (c.w + texture(uClothC, vec3(vAt+d, pLayer)).w + texture(uClothC, vec3(vAt-d, pLayer)).w
        + texture(uClothC, vec3(vAt+t, pLayer)).w + texture(uClothC, vec3(vAt-t, pLayer)).w);
    }
    vec4 a = about(${EXTRA.dyeA}), b = about(${EXTRA.dyeB}), sk = about(${EXTRA.skin});
    float up = smoothstep(.56, .9, c.z), low = 1. - smoothstep(.1, .44, c.z); vec2 p = vAt * vec2(1.7, 1.06);
    diffuseColor.rgb *= mix(vec3(1.), a.rgb * pattern(a.w, p), up) * mix(vec3(1.), b.rgb * pattern(b.w, p), low);
    diffuseColor.rgb *= mix(vec3(1.), sk.rgb, c.w);
    pSkin = c.w; pRough = mix(mix(.92, sk.w, up), .65 + .13*grain(p*58.), pSkin); pAmp = mix(.0042, .001, pSkin); pGloss = mix(.5, .74, pSkin);
    if (vKind == ${Kind.Shoe}) {
      // Shoes have their own island, with the welt five rings in from the sole.
      float edge = min(vAt.x*1024.-870.,1018.-vAt.x*1024.) / 148.;
      float upper = smoothstep(.2,.25,edge) * (1.-pSkin);
      float welt = bell(edge-.177,.012) * (1.-pSkin);
      pRough = mix(.72,.54,upper) - .13*welt; pAmp = .0026; pGloss = .74 + .26*upper;
      diffuseColor.rgb *= 1. + .14*welt - .1*bell(edge-.215,.009);
      woven(p, texDx*vec2(1.7,1.06), texDy*vec2(1.7,1.06), 1., upper*.42, diffuseColor.rgb);
      if (vHeightGroom.z > .5) {
        // The vamp is unrolled from heel to toe. Rounded flat laces pass
        // alternately above and below one another between paired eyelets.
        vec2 st = (vAt * vec2(1024.,640.) - vec2(944.,326.)) / vec2(148.,164.);
        float u = st.x, v = st.y, span = .091 + .095*(v-.5);
        // The photographed outsole ends in a strip of stretched pixels.
        // Carry the rubber around the toe without stretching the old edge.
        float bumper = smoothstep(.766,.905,v) * (1.-.68*upper*(1.-smoothstep(.835,.96,v)));
        vec3 rubber = textureLod(uClothY, vec3(888./1024.,451./640.,pLayer),2.).rrr;
        diffuseColor.rgb = mix(diffuseColor.rgb,lin(rubber)*vec3(.95,.94,.92),bumper);
        // The original opening includes a narrow strip of bare ankle.
        float lining = (1.-smoothstep(.33,.45,v))*smoothstep(.2,.25,edge);
        diffuseColor.rgb = mix(diffuseColor.rgb,lin(rubber)*vec3(.69,.7,.71),lining*max(pSkin,smoothstep(.04,.119,diffuseColor.r-diffuseColor.b)));
        float tread = (1.-smoothstep(.095,.135,edge)) * (1.-pSkin);
        float grooves = band(v*29.+1.8*edge,.28);
        float seam = bell(v-.789-.32*u*u,.006);
        diffuseColor.rgb *= (1.-.29*tread-.14*tread*grooves-.19*upper*seam);
        pAmp *= 1.-bumper;
        float across = abs(u) - span, row = (v-.493)*27.;
        float blur = clamp(fwidth(u)+fwidth(v), .001, .08);
        float facing = (1.-smoothstep(.004,.015+blur,across))*smoothstep(.42,.46,v)*(1.-smoothstep(.66,.7,v));
        float eye = length(vec2(across, (fract(row+.5)-.5)*.043));
        float holes = 1.-smoothstep(.007,.012+blur,eye);
        float mount = smoothstep(.46,.49,v)*(1.-smoothstep(.65,.68,v));
        float tongue = smoothstep(.014,.028,-across);
        float a = abs(fract(row + .5*u/span)-.5), b = abs(fract(row - .5*u/span)-.5);
        float line = min(a,b), aa = min(.45,blur*14.);
        float lace = (1.-smoothstep(.13-aa,.21+aa,line))*facing*mount;
        float shadow = (1.-smoothstep(.18,.42+aa,line))*facing*mount;
        float ridge = max(bell(line,.16),.56*bell(a,.2));
        float panel = bell(across-.028,.005+blur)*mount;
        float along = min(1.,.005/blur);
        float mesh = band(u*91.,.36)*band(v*128.,.46);
        diffuseColor.rgb *= 1. - upper * (.27*mesh+.1*panel + .14*bell(v-.777,.007+blur));
        diffuseColor.rgb *= 1.-.33*shadow-.55*mount*holes-.22*facing*tongue;
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.69,.68,.65) * (.71 + .29*ridge),lace);
        float strand = a < b ? row + .5*u/span : row - .5*u/span;
        float slope = -.0018*lace*(fract(strand)-.5)*ridge*along*29.;
        vec2 grad = vec2((a < b ? .5 : -.5)/span,27.) / vec2(148.,164.);
        pWeave += slope * vec2(dot(texDx*vec2(1024.,640.),grad),dot(texDy*vec2(1024.,640.),grad));
        pRough = mix(pRough,.82,lace);
      }
    }
    else {
      vec2 channels = about(${EXTRA.fixation}).zw;
      float weave = mix(channels.x, channels.y, low);
      // The limbs have their own UV islands. Run the seam inside each leg
      // and the coverstitch around the top of each cuff in chart metres.
      vec2 px = vAt*vec2(1024.,640.);
      bool leg = px.x >= 640. && px.x < 864. && px.y < 448.;
      bool arm = px.x >= 864. && px.y < 320.;
      vec2 local = leg ? (px-vec2(646.,6.))/vec2(212.,436.) : (px-vec2(870.,6.))/vec2(148.,308.);
      float hem = (1.-local.y)*(leg ? .79 : .56);
      float seam = abs(local.x-.25)*(leg ? .38 : .25);
      float width = max(.00015,.68*fwidth(hem));
      float pitch = band(p.x*270.,.68);
      float thread = (1.-smoothstep(.00027,.00053+width,abs(abs(hem-.032)-.002))) * .0007/(.0007+width);
      float dart = 1.-smoothstep(.00085,.0017+fwidth(seam),seam);
      if (arm || leg) diffuseColor.rgb *= 1. + (1.-pSkin) * (thread*(.31*pitch-.22) - .13*dart);
      float bare = smoothstep(.5,.98,pSkin);
      float relief = skinGrain(p,texDx*vec2(1.7,1.06),texDy*vec2(1.7,1.06));
      pPore = bare * relief;
      diffuseColor.rgb *= 1. + vec3(.18,.24,.31)*pPore;
      // A skin-to-shirt brightness jump would otherwise emboss the matte edge.
      pAmp *= 1. - 3.2*pSkin*(1. - pSkin);
      ${FABRIC}
      if (arm) {
        float wrist = smoothstep(.815,.965,local.y)*pSkin;
        diffuseColor.rgb = mix(diffuseColor.rgb,about(${EXTRA.hand}).rgb*(1.+.22*pPore),wrist);
        pAmp *= 1.-wrist;
      }
      if (arm || leg) {
        vec2 st = vec2(local.x*(leg ? .39 : .243),local.y*(leg ? .83 : .55));
        vec3 colour = skinTint(st,dFdx(st),dFdy(st));
        float strength = arm ? .61*(1.-.58*smoothstep(.84,.98,local.y)) : .57;
        diffuseColor.rgb *= 1. + colour * bare * strength;
        pRough -= .18*colour.r*bare;
      }
      if (leg && vHeightGroom.z > .5) {
        // The leg atlas includes part of the old shoe. Cover that strip
        // with a ribbed ankle sock, ending inside the new shoe collar.
        float sock = smoothstep(.895,.904,local.y);
        float rib = band(local.x*68.,.55);
        float binding = bell(local.y-.908,.004);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.62,.61,.58)*(.83+.12*rib-.17*binding),sock);
        pAmp *= 1.-sock; pSkin *= 1.-sock;
        pRough = mix(pRough,.88,sock);
      }
      if (vHeightGroom.y > .5 && px.x < 640.) {
        float x = px.x-320., y = px.y-6.;
        float span = max(.26,fwidth(x)), detail = 1.-smoothstep(.8,3.8,span);
        float torso = smoothstep(0.,6.,y)*(1.-smoothstep(347.,362.,y));
        float tape = (1.-smoothstep(4.-span,5.+span,abs(x)))*torso;
        float teeth = band(y*.45+.5*step(0.,x),.56) * bell(abs(x)-1.05,.92+span*.3) * tape;
        float stitches = bell(abs(x)-6.3,.32+span*.52) * band(y*.34,.68)*torso;
        float slider = smoothstep(11.,13.,y)*(1.-smoothstep(18.,20.,y))*(1.-smoothstep(2.2,3.6,abs(x)));
        float pull = (1.-smoothstep(1.4,2.4,abs(x+.19*(y-19.)))) * smoothstep(17.,19.,y)*(1.-smoothstep(34.,36.,y));
        float fittings = max(slider,pull);
        float yoke = bell(y-138.+.28*abs(x),1.1 + span) * smoothstep(11.,23.,abs(x))*(1.-smoothstep(120.,148.,abs(x)));
        diffuseColor.rgb *= 1.-.48*tape-.26*stitches*detail-.21*yoke;
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.22,.235,.25),min(1.,.74*fittings+.43*teeth));
        pRough = mix(pRough,.27,max(fittings,teeth));
        float toothSlope = -.00075*teeth*detail*sin(6.283185*(y*.45+.5*step(0.,x)));
        pWeave += toothSlope * vec2(texDx.y,texDy.y)*640.;
        // Small wet beads anchored to the panels. The specular lobe
        // catches the light on the upper side of each resolved drop.
        vec2 cells = p*153.; vec2 id = floor(cells);
        vec2 drop = fract(cells)-.5 + .31*(vec2(hash2(id),hash2(id+9.))-.5);
        float bead = (1.-smoothstep(.05,.16,length(drop))) * step(.84,hash2(id-17.));
        bead *= uWetness * (1.-smoothstep(.0008,.0027,max(length(texDx),length(texDy)))) * (1.-tape)*torso;
        pRough = mix(pRough,.19,bead);
        pWeave -= 3.8*bead*vec2(dot(drop,texDx),dot(drop,texDy));
      }
    }
  } else if (vKind == ${Kind.Hand}) {
    // Light and dark of a pictured hand on the colour of this person's skin.
    float palmar = 1. - smoothstep(-.3, .15, vCard.x), nail = vCard.y;
    vec4 back = textureGrad(uHandPhoto, vec3(vPhoto.xy, 0.), dFdx(vPhoto.xy), dFdy(vPhoto.xy));
    vec4 inner = textureGrad(uHandPhoto, vec3(vPhoto.zw, 1.), dFdx(vPhoto.zw), dFdy(vPhoto.zw));
    float photoWeight = smoothstep(.61,.96,mix(back.a,inner.a,palmar)) * smoothstep(.035,.48,abs(vCard.x));
    vec3 shot = mix(back.rgb / vec3(.5866,.2573,.144), inner.rgb / vec3(.6601,.2894,.1788), palmar);
    shot = mix(vec3(1.), clamp(shot, .31, 1.85), photoWeight);
    vec3 skinTone = about(${EXTRA.hand}).rgb;
    vec3 palmTone = mix(skinTone, vec3(.59,.29,.19), .28 * palmar);
    float distal = smoothstep(.21,.39,vPhoto.y);
    diffuseColor.rgb = mix(mix(skinTone,palmTone,distal), mix(skinTone, vec3(.64,.34,.28), .47), nail) * mix(vec3(1.),shot,distal*(.72-.33*nail));
    pSkin = 1.;
    // Both photographs already follow the fingers as they curl. Reuse their
    // filtered luminance for shallow creases and a slightly drier palm.
    pPore = clamp(dot(shot, vec3(.3, .6, .1)) - 1., -.42, .42);
    vec2 focusUV = vPhoto.xy*.24;
    vec3 pigmentation = skinTint(focusUV,dFdx(focusUV),dFdy(focusUV));
    diffuseColor.rgb *= 1. + pigmentation*(.61-.25*palmar)*(1.-nail)*(.44+.56*distal);
    float joint = bell(vPhoto.y - .54,.057) + .58*bell(vPhoto.y - .72,.046);
    diffuseColor.rgb *= 1. + vec3(.03,-.082,-.094)*joint*(1.-nail);
    pPore = (pPore*distal+.65*skinGrain(focusUV,dFdx(focusUV),dFdy(focusUV)))*(1.-.86*nail);
    pRough = mix(.57 + .055*palmar + .11*grain(vPhoto.xy*12.) - .1*pPore,.315,nail); pGloss = .74+.21*nail;
  } else if (vKind == ${Kind.Phone}) { diffuseColor.rgb = vec3(.012); pRough = .18; pGloss = 1.; }
  else {
    vec4 s = about(${EXTRA.stole}); vec2 p = vAt * (vKind == ${Kind.Mask} ? vec2(.14, .1) : vec2(.36, 1.5));
    pRough = .95; float weave = vKind == ${Kind.Wrap} ? 1. : 0.;
    if (vKind == ${Kind.Mask}) {
      diffuseColor.rgb = s.rgb * (.93 + .07 * sin(vAt.y * 25.));
      woven(p, dFdx(p), dFdy(p), 2., .7, diffuseColor.rgb);
    }
    else if (vKind == ${Kind.Wrap}) {
      p = vAt * vec2(.51,.13);
      float stitch = bell(vAt.y - .912, .009) * band(p.x * 355., .6);
      float phase = (vAt.x - .5)*6.283185;
      float pleat = sin(vAt.y*17.9 + 3.*sin(phase) + 5.*cos(phase) + 1.1*cos(3.*phase + 2.1*vAt.y));
      diffuseColor.rgb = about(${EXTRA.hair}).rgb * vec3(.54,.50,.46) * (.98 + .065*pleat + .11*stitch + .09*grain(p*vec2(180.,40.)));
      ${FABRIC}
    }
    else {
      // Long folds, uneven yarn and a tighter band at each end of the wrap.
      float fold = grain(p * vec2(60., 14.)), yarn = grain(p * vec2(190., 68.));
      float rib = band(p.x * 100. + .12 * sin(p.y * 19.) + .3 * soft(p * vec2(24., 12.)), .34) - .34;
      float endDist = min(p.y, 1.5 - p.y), blur = .5 * fwidth(p.y) + .001;
      float hem = 1. - smoothstep(.016 - blur, .016 + blur, endDist);
      float seam = (1. - smoothstep(.0006, .0006 + blur, abs(endDist - .014))) * min(1., .0015 / blur);
      float stitch = band(p.x / .005, .6);
      diffuseColor.rgb = s.rgb * pattern(s.w, p) * (.97 + .28 * fold + .18 * yarn - .13 * rib - .09 * hem + seam * (.24 * stitch - .21));
      pRough = .92 + .08 * yarn + .04 * rib;
      ${FABRIC}
    }
  }
  // The head atlas repeats the underside of the beard down its last rings.
  // Fade below the jaw into the actor's linear skin tone on BOTH charts.
  // Leave the nape under long hair, and dyed parts of the collar, intact.
  float neck = 0., below = vPhoto.y - ${CHIN_ROW - MOUTH_ROW}.;
  if (vKind == ${Kind.Head}) {
    // The foreshortened underside samples the dark hair matte even on
    // clean-shaven charts. Fade it out before the upright neck begins.
    // At the collar carry the match farther around each side on bare skin.
    float flank = pSkin * smoothstep(4.,6.,below);
    neck = smoothstep(.36, 3.2, below) * (1. - smoothstep(16. + 4.*flank, 22., abs(vPhoto.x)));
    if (about(${EXTRA.hair}).w < -.5) {
      neck = 0.;
      diffuseColor.rgb = mix(diffuseColor.rgb,about(${EXTRA.hair}).rgb * vec3(.5,.46,.42),smoothstep(.15,2.4,below));
    }
  } else if (vKind == ${Kind.Cloth} && vAt.x < .625) {
    neck = pSkin * (1. - smoothstep(.055, .115, vAt.y));
  }
  if (neck > 0.) {
    // Both charts use the same rest-space skin. Stretch a coarser sample
    // across the throat for shallow transverse folds with filtered relief.
    float span = max(length(cardDx), length(cardDy));
    float pore = skinGrain(vCard, cardDx, cardDy);
    float mottling = (soft(vCard * 95.) - .5) * (1. - smoothstep(.003, .01, span));
    vec2 scale = vec2(1.3,4.);
    float folds = textureGrad(uPores, vCard * scale, cardDx * scale, cardDy * scale).r - .5;
    vec3 tone = about(${EXTRA.hand}).rgb * vec3(.735, .692, .673);
    if (vKind == ${Kind.Head}) {
      // The slight hollow inside each tendon fades before the collar overlap.
      float ridge = abs(vPhoto.x) - (22.5 - 2.*below);
      tone *= 1. + (.034*bell(ridge,2.7) - .042*bell(ridge+3.1,3.2)) * (1. - smoothstep(4.,6.,below));
    }
    tone *= 1. + .2*pore + .16*folds + vec3(.054,.103,.124)*mottling + .6*skinTint(vCard,cardDx,cardDy);
    diffuseColor.rgb = mix(diffuseColor.rgb, tone, neck);
    pSkin = mix(pSkin, 1., neck); pRough = mix(pRough, .63 - .13*pore + .08*mottling - .04*folds, neck);
    pGloss = mix(pGloss, .72, neck); pAmp *= 1. - neck; pPore = mix(pPore, .62*pore + .48*folds, neck);
    pHair *= 1. - neck;
  }
  // Fine moisture catches the sky on skin and darkens groomed strands.
  // The lens, eye film and mouth cavity already have separate responses.
  float dampSkin = uWetness * pSkin * (1.-pOrbit) * (1.-pLip) * (.31+.52*smoothstep(-.35,.8,vOut.y));
  pRough = mix(pRough,min(pRough,.38+.1*pPore),dampSkin);
  pGloss = mix(pGloss,.96,dampSkin);
  diffuseColor.rgb *= 1. - .21*pHair*uWetness;
  pRough = mix(pRough,.39,pHair*uWetness);
  // Follow the cloth chart as the actor moves. Horizontal folds catch more
  // rain; splashes soak hems and shoes. Keep skin, glasses and eyes separate.
  if (uWetness > 0. && (vKind == ${Kind.Cloth} || vKind == ${Kind.Shoe} || vKind == ${Kind.Wrap} || vKind == ${Kind.Stole})) {
    float exposed = smoothstep(-.25, .75, vOut.y);
    float splash = 1. - smoothstep(.08, .42, vHeightGroom.x);
    float soak = saturate(.16 + .53 * exposed + .55 * splash + .32 * (soft(vAt * vec2(17.,8.)) - .5));
    float wet = soak * uWetness * (1. - pSkin);
    diffuseColor.rgb *= 1. - wet * (vKind == ${Kind.Shoe} ? .26 : .4);
    pRough = mix(pRough, min(pRough, vKind == ${Kind.Shoe} ? .22 : .54), wet);
    pGloss = mix(pGloss, 1., wet);
  }
  // The final roughness already accounts for rain matting loose fibres.
  if (vKind == ${Kind.Cloth} || vKind == ${Kind.Wrap} || vKind == ${Kind.Stole} || vKind == ${Kind.Mask}) {
    pNap = (1. - pSkin) * smoothstep(.54, .91, pRough);
  }
  if (pNap > 0.) pSheen = pNap * (.032 + .135 * sqrt(saturate(diffuseColor.rgb)));
  diffuseColor.a = cover;
  if (cover < .08) discard;`

/** Folds, seams and strands: darker in the picture means deeper. Read a whole texel apart, or a pixel where that is more. */
const NORMAL = /* glsl */ `#include <normal_fragment_maps>
  // A lock is lit like the head it lies on, whichever way it is seen.
  if (vKind == ${Kind.Hair}) normal = normalize(vNormal);
  if (vKind == ${Kind.Head}) {
    // Transport the original smooth normal through just the expression.
    // The change in each posed tangent projected onto N is the tilt to
    // cancel. Keep the crease soft where the mouth grid folds at the seal.
    vec2 tilt = vec2(dot(normal,dFdx(vExpression)),dot(normal,dFdy(vExpression)));
    float muscle = 1.-.72*pOrbit-.26*pLip;
    normal = reliefNormal(normal,sx,sy,.68*muscle*tilt,.25);
  }
  if (pAmp > 0. && vKind != ${Kind.Hair}) {
    // Keep the mip choice independent of masks, speech and the offset taps.
    vec2 size = vec2(vKind == ${Kind.Head} ? textureSize(uHeadY, 0).xy : textureSize(uClothY, 0).xy);
    vec2 dx = texDx, dy = texDy;
    float gx = max(1., 1.6 / max(length(dx * size), 1e-4)), gy = max(1., 1.6 / max(length(dy * size), 1e-4)); dx *= gx; dy *= gy;
    vec3 a = vec3(pAt + dx, pLayer), b = vec3(pAt - dx, pLayer), c = vec3(pAt + dy, pLayer), d = vec3(pAt - dy, pLayer);
    vec2 dh = vKind == ${Kind.Head}
      ? vec2(textureGrad(uHeadY, a, texDx, texDy).r - textureGrad(uHeadY, b, texDx, texDy).r,
             textureGrad(uHeadY, c, texDx, texDy).r - textureGrad(uHeadY, d, texDx, texDy).r)
      : vec2(textureGrad(uClothY, a, texDx, texDy).r - textureGrad(uClothY, b, texDx, texDy).r,
             textureGrad(uClothY, c, texDx, texDy).r - textureGrad(uClothY, d, texDx, texDy).r);
    normal = reliefNormal(normal, sx, sy, dh * pAmp * .5 / vec2(gx, gy), mix(.56, .26, pSkin));
  }
  // Soft tissue scatters over more than one pore. Keep the fine relief
  // for reflections while the low frequencies follow the underlying shape.
  pBroad = normalize(mix(normal, nonPerturbedNormal, .56 * pSkin));
  if (vKind == ${Kind.Head} || vKind == ${Kind.Hand} || vKind == ${Kind.Cloth} || vKind == ${Kind.Wrap} || vKind == ${Kind.Stole} || vKind == ${Kind.Shoe} || vKind == ${Kind.Mask}) {
    vec2 pores = vec2(dFdx(pPore), dFdy(pPore)) * .00021 * (1. - .76 * pLip);
    vec2 lids = vec2(dFdx(pLidHeight), dFdy(pLidHeight));
    normal = reliefNormal(normal, sx, sy, (pores + lids) * pSkin + pWeave, .13 + .15 * pOrbit);
  }
  if (pWet > 0.) normal = normalize(normal + pCornea * pWet);
  if (pHair > 0.) {
    // Lines of constant U follow the sides and the flyaway cards; the
    // knot island is laid out horizontally. Project onto the moving lock.
    float sweep = vHeightGroom.y * (1. - smoothstep(.08, .24, vAt.y));
    vec2 across = mix(vec2(1.,0.), vec2(0.,1.), max(sweep, step(.85, vAt.y)));
    vec2 du = vKind == ${Kind.Hair} ? vec2(cardDx.x,cardDy.x) : vec2(dot(texDx,across), dot(texDy,across));
    vec3 strand = sy * du.x - sx * du.y;
    strand -= normal * dot(normal, strand);
    float len = length(strand);
    pStrand = strand / max(len, 1.e-12);
    pHair *= smoothstep(1.e-12, 1.e-10, len);
  }`

/** Scatter incident diffuse light only, leaving the full-resolution albedo and surface highlights intact. */
const LIGHT = /* glsl */ `
  ${RIM}
  uniform float uRimStrength;
  void RE_Direct_People(const in IncidentLight l, const in vec3 p, const in vec3 N, const in vec3 V, const in vec3 cc, const in PhysicalMaterial m, inout ReflectedLight r) {
    float nl = dot(N, l.direction);
    vec3 d = vec3(saturate(nl));
    float scatter = clamp(uSkinScatter, 0., 2.) * pSkin;
    if (scatter > 0.) {
      // Average max(0, nl) over +/- w and normalize its integral over
      // all light directions. Red diffuses furthest across the terminator.
      vec3 w = vec3(.46, .26, .18) * (vKind == ${Kind.Head} ? 1. : .7);
      vec3 cosine = mix(vec3(nl), vec3(dot(pBroad, l.direction)), vec3(.91,.67,.48));
      vec3 edge = max(w - abs(cosine), vec3(0.));
      vec3 soft = (saturate(cosine) + edge * edge / (4. * w)) / (1. + w * w / 3.);
      d = mix(d, soft, scatter * (.94 - .22 * scatter));
      // Transfer a fraction of the front lobe to the opposite hemisphere.
      // Both lobes receive the same light attenuation and shadow visibility.
      vec3 through = vec3(.14, .042, .021) * (vThin * scatter);
      d = mix(d, vec3(saturate(-nl)), through);
    }
    r.directDiffuse += d * l.color * BRDF_Lambert(m.diffuseContribution);
    vec3 surface = BRDF_GGX(l.direction, V, N, m);
    if (pSkin > 0. && nl > 0.) {
      // Share a single reflection budget between dry skin and a finer oil film.
      PhysicalMaterial film = m;
      film.roughness = max(.37 - .045 * pLip, m.roughness - .14);
      float share = pSkin * mix(.2, .06, smoothstep(.51, .66, m.roughness)) + .065 * pLip;
      surface = mix(surface, BRDF_GGX(l.direction, V, N, film), share);
    }
${FIBRE_LIGHT}
    r.directSpecular += pGloss * saturate(nl) * l.color * surface;
    r.directSpecular += pCatch * saturate(nl) * l.color * RECIPROCAL_PI;
    r.directSpecular += fresnelRim(N, V, l.direction, l.color, m.diffuseContribution, m.roughness,
      uRimStrength * pOpen * pGloss * (1. - pWet));
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_People`
