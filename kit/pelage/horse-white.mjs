function ramp(v, low, high) {
  const t = Math.max(0, Math.min(1, (v-low)/(high-low)))
  return t*t*(3-2*t)
}

export default function whiteHorse(x, h, z, tint) {
  const side = Math.abs(x)
  // Broad, staggered dapples on the quarters and shoulders. The barrel's
  // vertices are roughly .3 apart, so finer markings disappear there.
  const flank = ramp(side,.25,.53)*Math.exp(-1.6*(h-2.74)**2)
  const quarters = Math.exp(-2.2*(Math.abs(z)-1.12)**2)
  const u = 8*z + 3*x + 1.1*Math.sin(4*h+z)
  const v = 8.5*h - 2*x + .85*Math.sin(3*z-2*h)
  const dapple = Math.sin(u)*Math.cos(v) + .36*Math.sin(5*h+6*z-4*x)
  const silver = flank*(.42+.58*quarters)*(.13-.18*dapple)
  const crest = ramp(h,3.2,3.63)*(1-ramp(z,1.3,2.52))*Math.exp(-9*x*x)

  // The bridge slopes forward toward the separate muzzle primitive.
  const nose = ramp(z-.65*(h-3.6),2.99,3.34)*ramp(h,3.1,3.4)
  const blaze = Math.exp(-92*x*x - 8*(h-4.1)**2 - 25*(z+.66*(h-4.1)-3.09)**2)
  const orbit = Math.exp(-49*(side-.245)**2 - 79*(h-4.14)**2 - 43*(z-2.92)**2)
  const ear = ramp(side,.11,.18)*ramp(h,4.4,4.57)*ramp(z,2.49,2.55)*(1-ramp(z,2.7,2.81))
  const tip = ear*ramp(h,4.62,4.81)
  const inner = ear*(1-tip)*ramp(z,2.55,2.62)

  const knee = Math.exp(-13*(h-1.15+.055*z)**2)*ramp(side,.2,.34)
  const dust = 1-ramp(h+.06*Math.sin(8*z+5*x),.12,.66)
  const shade = 1.06 - silver - .14*crest - .18*knee - .36*dust
    + .21*blaze - .49*orbit - .55*nose - .21*ear - .31*tip
  // Cool the ivory base toward pearl, retaining warm skin and fetlocks.
  tint.r *= shade*(1+.18*inner+.08*dust-.08*silver)
  tint.g *= shade*(.98-.12*inner-.05*dust)
  tint.b *= shade*(1.15+.21*silver-.18*inner-.22*dust-.11*orbit)
}

export function motion(out, time, walk, phase, fast) {
  const breath = Math.sin(1.38*time+.44*Math.sin(.59*time))
  const alert = ramp(Math.sin(.91*time+.63*Math.sin(.52*time)),.34,.9)*(1-.84*walk)
  const glance = alert*Math.sin(.41*time+.93)
  // Two forefoot contacts per walk stride. Let the poll follow the neck
  // a little late; the gallop already has a strong single nod.
  const step = walk*(1-fast), run = walk*fast
  out.pitch += .014*breath*(1-.72*walk) - .019*alert
    + .021*step*Math.sin(2*phase) + .012*run*Math.sin(phase+.55)
  out.yaw += .058*glance + .008*step*Math.sin(phase-.35)
  out.roll += -.013*glance - .011*step*Math.cos(phase-.28)

  // The authored swish starts at Tail3. Keep the dock's short flick and
  // smaller recoil inside one pulse, even when the interval stretches.
  const swish = 1.18*time+.73*Math.sin(.51*time)
  const flick = ramp(Math.sin(swish),.78,.99)*(1-.58*walk)
  out.tail += .066*flick*Math.sin(4*swish+2.34)*Math.sin(.47*time+.9)
    + .023*step*Math.sin(phase+.42) + .011*run*Math.sin(phase-.63)
  out.lift += .018*flick + .007*step*Math.cos(2*phase-.75) + .014*run*Math.cos(phase-.4)
}
