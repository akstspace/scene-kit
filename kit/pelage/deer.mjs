function bell(t) {
  return Math.exp(-t*t)
}

export default function deer(x, h, z, tint) {
  const side = Math.abs(x)
  // The dorsal stripe narrows as it climbs the nape.
  const spine = bell(x/.22)*bell((h-3.01)/.33)*bell(z/1.53)
  const nape = bell((z-1.34-.52*(h-3.3))/.21)*bell((h-3.37)/.54)
  const flank = bell((side-.48)/.25)*bell((h-2.27)/.54)*bell(z/1.48)
  const grain = Math.sin(6*z+3*h+2*x)*Math.cos(8*h-2*z)
  const throat = bell((z-1.86-.43*(h-2.93))/.24)*bell(x/.22)*bell((h-2.93)/.72)

  // Feather the amber eye surround into the pale cheek and whisker pad.
  const orbit = bell((h-3.91)/.19)*bell((z-2.06)/.22)*bell((side-.24)/.095)
  const cheek = bell((h-3.68+.21*(z-2.08))/.115)*bell((z-2.24)/.37)*bell((side-.2)/.115)
  const bridge = bell(x/.133)*bell((h-3.92+.52*(z-2.32))/.11)*bell((z-2.32)/.4)
  const muzzle = bell((z-2.69)/.117)*bell((h-3.68)/.115)
  const ear = bell((h-4.02-.84*(side-.49))/.135)*bell((side-.49)/.19)*bell((z-1.69)/.095)
  const tip = bell((side-.73)/.12)*bell((h-4.23)/.17)

  // Hind hocks sit higher than the front knees. Keep the inner legs pale.
  const joint = 1.17-.1*Math.tanh(3*z)
  const knee = bell((h-joint)/.2)*bell((side-.43)/.105)
  const fetlock = bell((h-.25)/.29)
  const pale = .32*throat+.34*cheek+.24*orbit+.16*ear
  const shade = (1+(.29+.085*grain)*flank-.32*spine-.25*nape)
    * (1+pale-.29*bridge-.49*muzzle-.53*tip) * (1-.3*knee-.39*fetlock)
  tint.r *= shade*(1+.1*ear-.08*tip)
  tint.g *= shade*(1+.13*flank+.28*pale-.17*ear)
  tint.b *= shade*(1+.5*pale+.16*nape+.16*fetlock-.08*flank-.18*ear)
}

export function motion(out, time, walk, phase, fast) {
  const step = walk*(1-fast), bound = walk*fast
  // Turn briefly towards a sound, keeping a steadier gaze when bounding.
  const cue = 1.67*time+.7*Math.sin(1.13*time)
  const listen = (.5+.5*Math.sin(cue))**6 * (1-.52*step-.91*bound)
  const turn = listen*Math.tanh(2.7*Math.cos(.71*time+.32))
  out.yaw = .103*turn+.009*step*Math.sin(phase-.6)
  out.roll = -.024*turn+.007*step*Math.cos(phase-.3)
  out.pitch = -.038*listen+.012*step*Math.sin(2*phase-.6)+.018*bound*Math.sin(phase+.3)

  // The clip already flicks the tail tip. Vary the lift at the base.
  const flick = 2.03*time+.85*Math.sin(.79*time)
  const flag = (.5-.5*Math.cos(flick))**18 * (.66+.34*Math.cos(1.29*time)) * (1-bound)
  out.tail = .107*flag*Math.sin(.88*time+.3)+.011*step*Math.sin(phase-1.4)
  out.lift = .093*flag+bound*(.067+.018*Math.sin(phase-1.1))
}
