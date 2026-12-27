function ramp(v, a, b) {
  const t = Math.max(0, Math.min(1, (v-a)/(b-a)))
  return t*t*(3-2*t)
}

function soft(x, y = 0, z = 0) {
  return Math.exp(-x*x-y*y-z*z)
}

export default function pug(x, y, h, tint) {
  const side = Math.abs(x), wave = Math.sin(9*y+4*x)*Math.sin(7*h-3*y)
  // Narrow sable trace within the saddle, fading out before the curled tail.
  const saddle = ramp(h+.05*wave,1.16,2.12)*ramp(y,1.31,.48)*ramp(y,-1.27,-.88)
  const trace = saddle*soft(x/.21,(y-.03)/1.21)
  const bib = soft(x/.42,(y-1.17)/.56,(h-1.22)/.48)
  const ruff = soft((h-1.66-.46*x*x)/.081,(y-1.53)/.29)
  const paw = ramp(h,.29,.052), front = ramp(y,-.3,.6)
  const toe = Math.abs(side-.55+.12*front)
  const groove = soft((toe-.041)/.021,(y+.56-1.65*front)/.119,(h-.079)/.06)

  // The shader paints the central mask. Carry its edges onto the temples
  // and into the fold below the jaw, leaving the brown ear and sole pigment.
  const cheek = soft((side-.347)/.112,(y-1.685)/.172,(h-2.32)/.155)
  const chin = soft(x/.37,(y-1.648)/.16,(h-1.82-.34*x*x)/.097)
  const thumb = soft(x/.096,(y-1.468)/.168,(h-2.592)/.072)
  const root = soft((side-.45+.46*(h-2.4))/.098,(y-1.435)/.267,(h-2.38)/.187)
  const ear = ramp(side,.377,.51)*ramp(y,1.2,1.49)*ramp(h,1.99,2.16)
  const edge = ear*soft((y-1.59+.54*(h-2.32))/.115)
  const fold = .34*ruff+.31*chin+.42*root+.43*cheek+.32*thumb
  const coat = 1+.038*wave-.097*saddle-.24*trace+.055*bib
  const shade = coat*(1-fold)*(1-.26*paw-.41*groove-.21*ramp(h,.09,.04))
  tint.r *= shade*(1-.14*ear+.31*edge)
  tint.g *= shade*(.975-.04*saddle+.083*bib+.14*ear+.32*edge-.067*paw)
  tint.b *= shade*(.963-.09*saddle+.16*bib+.42*ear+.51*edge-.12*paw)
}

export function motion(out, time, walk, phase, fast) {
  // The gaze leads a short, held head tilt. Let the nose follow the rig's
  // muzzle sniff a fraction later, mainly when a scent catches its attention.
  const look = .65*time+.63*Math.sin(.54*time)+.21*Math.sin(1.38*time)
  const interest = .76+.24*Math.cos(1.13*time-.9)
  const tilt = interest*Math.sin(look)**7, turn = interest*Math.sin(look+.16)**5
  const sniff = ramp(Math.sin(2.8*time-.16),.08,.94)*Math.sin(8.6*time-.51)
  // Steady the short neck against the existing twice-per-stride nod.
  out.pitch -= .016*tilt*tilt+.012*sniff+.018*walk*Math.sin(2*phase-.31)
  out.yaw += .036*turn+.009*walk*Math.sin(phase-.22)
  out.roll += .076*tilt*(1-.18*walk)+.013*walk*Math.sin(phase+.54)
}
