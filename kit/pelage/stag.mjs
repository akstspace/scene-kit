function falloff(a, b, c = 0) {
  return Math.exp(-a*a - b*b - c*c)
}

export default function stag(x, h, z, tint) {
  if (h <= .2) return
  const side = Math.abs(x)
  // Chestnut flanks, dark guard hairs on the ridge and above the pale socks.
  const flank = falloff((side-.57)/.32, (h-2.37)/.71, (z+.18)/1.62)
  const ridge = falloff(x/.28, (h-3.15)/.35, (z+.22)/1.58)
  const knee = falloff((h-1.3+.11*z)/.26, (side-.46)/.17)
  const shin = falloff((h-.69)/.39, (side-.42)/.19) * (.5+.5*Math.tanh((h-.44)/.09))
  let shade = 1 + .18*flank - .32*ridge - .27*knee - .31*shin
  let warmth = .52*flank + .17*knee

  // Follow the sloping nape, leaving a cream core down the front of the ruff.
  const mane = falloff((z-1.62-.39*(h-3))/.48, (h-3)/.78)
  const throat = falloff(x/.29, (h-2.9)/.54, (z-2.17)/.28)
  shade *= 1 - .41*mane + .26*throat
  warmth += .46*mane

  const brow = falloff((side-.3)/.13, (h-3.96)/.081, (z-2.39)/.19)
  const tear = falloff((side-.26)/.092, (h-3.79+.41*(z-2.54))/.061, (z-2.54)/.13)
  const cheek = falloff((side-.29)/.15, (h-3.59)/.17, (z-2.35)/.31)
  const muzzle = falloff((h-3.48)/.16, (z-2.98)/.105)
  shade *= 1 + .29*brow - .48*tear + .24*cheek - .39*muzzle
  warmth += .34*cheek

  // The ear cups rise outwards from the skull towards the dark tips.
  const cup = falloff((side-.53)/.135, (h-4-.78*(side-.5))/.088, (z-2.05)/.05)
  const tip = falloff((side-.72)/.115, (h-4.16)/.14, (z-2.04)/.13)
  shade *= 1 - .21*cup - .49*tip
  const sole = Math.min(1, (h-.2)/.16)
  const coat = sole*sole*(3-2*sole)
  tint.r *= 1 + coat*(shade*(1 + .29*warmth + .24*cup) - 1)
  tint.g *= 1 + coat*(shade*(1 - .17*warmth - .1*cup) - 1)
  tint.b *= 1 + coat*(shade*(1 - .35*warmth - .09*cup + .13*throat) - 1)
}

export function motion(out, time, walk, phase, fast) {
  // Lift the muzzle to scent just before turning. Keep the rack steady at speed.
  const seek = .83*time + .56*Math.sin(.68*time+.3)
  const alert = (1-.46*walk-.39*walk*fast)*(.78+.22*Math.sin(1.52*time))
  const glance = alert*Math.sin(seek)*falloff(Math.cos(seek)/.49, 0)
  const sniff = alert*falloff(Math.cos(seek+.15)/.48, 0)
  const step = walk*(1-fast)**2, bound = walk*fast**2
  out.pitch = -.038*sniff + .005*Math.sin(2.25*time+.36*Math.sin(time))
    + .009*step*Math.sin(2*phase-.5) + .014*bound*Math.sin(phase-.4)
  out.yaw = .072*glance + .009*step*Math.sin(phase+.3)
  out.roll = -.014*glance + .006*step*Math.sin(phase-.6)

  // A short tail gives a quick flick and settles back against the rump.
  const flick = 1.09*time + .55*Math.sin(.62*time+2)
  const twitch = (1-.78*bound)*falloff(Math.cos(flick)/.22, 0)*(.67+.33*Math.sin(1.38*time))
  out.tail = .104*twitch*Math.sin(flick) + .015*step*Math.sin(phase-1.2)
  out.lift = .074*twitch + bound*(.045+.015*Math.cos(phase-.9))
}
