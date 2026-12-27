function ramp(v, a, b) {
  const t = Math.max(0, Math.min(1, (v-a)/(b-a)))
  return t*t*(3-2*t)
}

export default function pig(x, y, h, tint) {
  // Pale guard hairs over the spine; softer peach along the belly and jowls.
  const crest = ramp(h+.09*y, 2.64, 4.36) * ramp(y, 4.22, 2.55) * ramp(y, -3.76, -3.25)
  const belly = ramp(h+.26*x*x, 2.56, 1.53) * ramp(h, 1.05, 1.59) * ramp(y, 4.47, 3.69)
  const pastern = ramp(h, 1.23, .19)
  const hoof = ramp(h, .39, .13)

  // Follow the slight turn of the head and the droop of each ear.
  const side = Math.abs(x+.03*(y-3.1)), f = y-.03*x
  const fold = h+.19*(f-4.34)
  const ear = ramp(side,.49,.79)*ramp(f,3.7,4.27)*ramp(fold,2.77,3.09)*ramp(fold,3.63,3.29)
  const cheek = Math.exp(-4*(f-3.94)**2 - 8*(h-2.27)**2 - 7*(side-.66)**2)
  const muzzle = ramp(f,4.15,4.94)*ramp(h,2.94,2.54)
  const tail = ramp(-y,3.58,4.15)*ramp(Math.abs(x),.65,.18)

  // Keep the mottling broad enough for the widely spaced flank vertices.
  const warp = Math.sin(2.2*y+2.7*h-1.6*x)
  const mottle = Math.sin(4*x+3*y+warp)*Math.sin(4.5*h-2.2*y+.7*warp)
    + .32*Math.sin(7*y+5*h-3*x+warp)
  const flush = .36*ear+.19*cheek+.27*muzzle+.2*tail+.066*mottle
  const value = 1+.13*crest+.09*belly-.19*pastern-.16*hoof-.026*mottle
  tint.r *= value-.27*flush-.12*muzzle
  tint.g *= value+.18*crest+.12*belly-flush-.08*pastern-.07*muzzle
  tint.b *= value-.11+.16*crest+.1*belly-.75*flush-.12*pastern
}

export function motion(out, time, walk, phase, fast) {
  // A low sweep of the rooting disc, with quick sniffs near the bottom.
  const dip = (.5+.5*Math.sin(1.72*time+.93*Math.sin(.64*time)-.75))**3
  const sniff = Math.sin(16*time+1.52*Math.sin(2.1*time))
  const sweep = 3.28*time+.88*Math.sin(.91*time)
  // Keep the sniff continuous when the feet start or stop.
  out.pitch += dip*(.069+.016*dip*sniff) - .012*walk*Math.sin(2*phase-.42)
  // Steady the long snout against the rig's double nod and lateral sway.
  out.yaw += .05*dip*Math.sin(sweep) + .009*walk*Math.sin(phase-.12)
  out.roll += .023*dip*Math.sin(sweep-.37) + .011*walk*Math.sin(phase-.66)
}
