function plume(u, v, w = 0) {
  return Math.exp(-u*u - v*v - w*w)
}

export default function wolf(x, h, z, tint) {
  const a = Math.abs(x)
  // Broken charcoal guard hairs along the spine, over buff flanks.
  const grain = Math.sin(17*h - 8*z + 6*x) * Math.sin(11*z + 14*x + 3*h)
  const saddle = plume(x/.32, (h-2.16+.055*grain)/.32, (z-.2)/1.62)
  const flank = plume((a-.39)/.22, (h-1.72-.07*grain)/.36, (z-.22)/1.45)
  const brush = plume((z+3)/.38, (h-2.13)/.35)
  const bib = plume(x/.32, (h-1.67)/.39, (z-1.68)/.34)

  // Follow the slant of the eye into the temple and the taper of the bridge.
  const orbit = plume((a-.223)/.11, (h-2.235+.42*(z-2.087))/.061, (z-2.087)/.16)
  const brow = plume((a-.18)/.095, (h-2.33)/.067, (z-2.15)/.117)
  const bridge = plume(x/.09, (h-2.23+.46*(z-2.22))/.115, (z-2.22)/.28)
  const cheek = plume((h-2.018+.12*(z-2.1))/.146, (z-2.12)/.41)
  const ear = plume((a-.34)/.122, (h-2.59)/.152, (z-2.04)/.16)
  const hollow = plume((a-.31-.35*(h-2.52))/.055, (h-2.52)/.092, (z-2.04)/.083)

  // Pale lower legs with a dark streak down the front of each foreleg.
  const shin = plume((h-.72)/.34, (z-1.039+.09*(h-.7))/.073, (a-.33)/.082)
  const legs = plume((h-.48)/.45, (a-.31)/.22) * (1-Math.exp(-95*h*h))
  const dark = .38*saddle + .59*brush + .66*orbit + .29*bridge + .44*ear + .38*shin
  // The throat tuft overlaps the chest on this rig. Shade the short pale
  // tips like the fur behind them, through both sides of the skin split.
  const throat = plume(x/.224, (h-1.665)/.163, (z-1.723)/.187)
  const light = .19*bib - .37*throat + .32*cheek + .4*brow + .42*hollow + .29*legs
  const ash = 1 + light - dark + .085*grain*(saddle+flank)
  const buff = .18*flank + .13*legs + .23*hollow + .11*brow + .055*cheek
  tint.r *= ash*1.065 + buff
  tint.g *= ash
  tint.b *= ash*(1.025 + .16*saddle) - .72*buff
}

export function motion(out, time, walk, phase, fast) {
  const track = walk*(1-fast), bound = walk*fast
  // Pause between brief checks of the wind. Narrow the search when tracking.
  const drift = 1.17*time+1.6 + .59*Math.sin(.83*time) + .63*Math.sin(.36*time)
  const check = (.5 + .5*Math.cos(drift))**5 * (1-.64*track-.91*bound)
  const turn = check*Math.sin(.58*time+.93)
  const sniff = check*(.042 + .008*Math.cos(22*time))
  out.yaw = .102*turn + .009*track*Math.sin(phase+.92)
  out.roll = -.024*turn + .007*track*Math.sin(phase+.43)
  out.pitch = .042*track + .021*bound - sniff + .005*Math.sin(1.56*time)
    + .008*track*Math.sin(2*phase+.3) - .012*bound*Math.sin(phase+.45)
  // Keep the brush low at a walk; let it trail the hips through each bound.
  out.tail = -.034*turn + .016*Math.sin(.85*time+.42*Math.sin(.51*time))
    + (.036*track+.009*bound)*Math.sin(phase-.81)
  out.lift = -.032*track + .021*bound + .021*check
    + .009*track*Math.sin(2*phase-1.1) - .021*bound*Math.sin(phase-.8)
}
