function fade(a, b = 0, c = 0) {
  return Math.exp(-a*a - b*b - c*c)
}

export default function cow(x, h, z, tint) {
  const side = Math.abs(x)
  // Chestnut along the withers, fading to fawn below the ribs and inside the thigh.
  const withers = fade((z-1.82)/1.07, (h-4.05)/.84)
  const flank = fade((z+1.26-.2*(h-3))/.57, (h-3.18)/.83)
  const belly = fade((h-2.04-.4*x*x)/.61, z/1.76)
  const thigh = fade((z+2.1)/.64, (h-2.17)/.67, x/.55)
  const throat = fade((z-3.04-1.12*(h-2.8))/.57, (h-2.78)/.51, x/.42)
  let tone = 1 - .2*withers - .14*flank - .16*throat
  let cream = .54*belly + .35*thigh

  // Follow the pale bridge as it slopes down to the muzzle, clear of the eyelids.
  const bridge = fade(x/(.19+.13*Math.max(0,h-3.38)), (z-4.75+.62*(h-3.6))/.24, (h-3.74)/.66)
  const socket = fade((side-.52)/.165, (h-3.81)/.123, (z-4.32)/.2)
  const cheek = fade((side-.43)/.23, (h-3.43)/.27, (z-4.19)/.34)
  const ear = fade((side-.865)/.225, (h-4.055-.23*(side-.865))/.094, (z-3.82)/.075)
  const tip = fade((side-1.14)/.105, (h-4.14)/.16, (z-3.84)/.14)
  tone += .13*bridge - .54*socket - .15*cheek - .35*tip
  cream += .14*bridge

  // Keep the cream socks, with darker joints and earth on the pasterns and switch.
  const joint = fade((h-1.24)/.28, (z-2.02)/.28) + fade((h-1.48)/.25, (z+2.79)/.34)
  const dust = fade((h-.17-.053*Math.sin(9*z+6*x))/.38) + fade((h-1.77)/.42, (z+2.95)/.21, x/.19)
  tone *= 1 - .23*joint - .34*dust
  tint.r *= tone*(1 + .21*cream + .08*ear)
  tint.g *= tone*(1 + .6*cream - .36*ear - .14*dust)
  tint.b *= tone*(1 + 1.24*cream - .23*ear - .27*dust)
}

export function motion(out, time, walk, phase, fast) {
  // A small rolling motion behind each chew, with pauses between bouts.
  const chew = 5.94*time + .33*Math.sin(1.13*time)
  const rest = 1 - walk, cud = rest*(.5 + .5*Math.sin(.53*time + .8*Math.sin(.29*time)))
  const step = walk*(1 - fast)
  out.pitch = .01*cud*Math.sin(chew) + .008*rest*Math.sin(1.63*time)
    + .009*step*Math.sin(2*phase - .68) - .006*walk*fast*Math.sin(phase)
  out.yaw = .019*rest*Math.sin(.71*time) - .012*step*Math.cos(phase - .39)
  out.roll = .008*cud*Math.cos(chew) + .006*step*Math.sin(phase - .48)

  // The idle clip already swings the lower tail. A brief flick starts at the root.
  const sweep = .81*time + .72*Math.sin(.26*time)
  const flick = (.5 + .5*Math.cos(sweep))**19 * (1 - .8*walk*fast)
  out.tail = .097*flick*Math.sin(6*sweep) + .027*walk*Math.sin(phase - 1.08)
  out.lift = .038*flick + .012*step*Math.sin(2*phase - .92)
}
