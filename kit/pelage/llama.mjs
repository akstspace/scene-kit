function ramp(v, low, high) {
  const t = Math.max(0, Math.min(1, (v-low)/(high-low)))
  return t*t*(3-2*t)
}

export default function llama(x, y, h, tint) {
  const side = Math.abs(x)
  const fleece = ramp(h,1.16,1.83)*(1-ramp(h,4.72,5.16))
  const locks = Math.sin(11*y+3*x+1.6*Math.sin(4*h+2*y))*Math.cos(6*h-4*x+y)
  const flank = Math.exp(-1.3*(h-2.67)**2 - 3*(side-.63)**2)
  const spine = ramp(h,3.03,3.78)*(1-ramp(y,.86,1.56))*Math.exp(-5*x*x)

  // Follow the neck's forward tilt from the brisket to the jaw.
  const neck = y-.18*(h-4.2)
  const bib = ramp(neck,1.58,1.96)*Math.exp(-10*x*x)*ramp(h,2.32,3.07)*(1-ramp(h,4.46,4.92))
  const nape = ramp(y,.84,1.41)*(1-ramp(neck,1.42,1.79))*ramp(h,3.36,4.06)*(1-ramp(h,4.92,5.53))
  const cuff = 1.14+.15*ramp(y,-.6,.6)
  const socks = Math.exp(-18*(h-cuff)**2)
  const dust = 1-ramp(h,.13,.61)

  // Leave the eyelids and lip seam to the face shader.
  const orbit = Math.exp(-34*(y-2.18)**2 - 56*(h-5.34)**2 - 48*(side-.24)**2)
  const blaze = Math.exp(-60*x*x - 9*(y-2.36)**2 - 12*(h-5.37)**2)
  const muzzle = ramp(h,4.55,4.8)*ramp(y+.42*(5.05-h),2.43,2.86)
  const ear = ramp(side,.2,.29)*ramp(h,5.39,5.63)
  const tip = ear*ramp(h,5.63,5.83)

  const shade = 1 + fleece*(.22*flank+(.09-.065*ramp(h,3.2,3.8))*locks) - .24*spine + .46*bib - .27*nape
    - .19*socks - .33*dust - .39*orbit + .12*blaze - .49*muzzle - .46*tip
  const warmth = .08 + .18*fleece + .24*dust + .22*ear + .14*orbit
  tint.r *= shade*(1+.29*warmth)
  tint.g *= shade*(1-.18*warmth+.13*bib)
  tint.b *= shade*(1-.54*warmth+.29*bib+.14*tip+.08*muzzle)
}

export function motion(out, time, walk, phase, fast) {
  // Lift the chin before a sideways look, then hold a slight listening tilt.
  const look = Math.sin(.99*time+.43*Math.sin(.63*time)) + .29*Math.sin(1.73*time)
  const strength = Math.abs(look)
  const turn = look*ramp(strength,.6,1.05)*(1-.15*walk)
  out.pitch -= .027*ramp(strength,.4,.92)
  out.yaw += .053*turn
  out.roll += .016*turn*ramp(strength,.79,1.1)

  // The long neck magnifies each nod. Steady the muzzle through the two
  // rises per stride and let the poll trail the lateral weight transfer.
  out.pitch += walk*(.012*Math.cos(2*phase)-.019*Math.sin(2*phase))
  out.yaw += .005*walk*Math.sin(phase+.2)
  out.roll += .012*walk*Math.sin(phase-.24)
}
