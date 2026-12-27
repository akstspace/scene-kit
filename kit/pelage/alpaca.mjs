function soft(x, y, z) {
  return Math.exp(-x*x - y*y - z*z)
}

export default function alpaca(x,h,z,tint) {
  const side = Math.abs(x)
  // Broad locks on the flanks, with a deeper saddle continuing up the nape.
  const locks = Math.sin(8*z + 3*x + Math.sin(9*h)) * Math.sin(7*h - 5*x + 2*z)
  const flank = soft((side-.51)/.39, (h-2.28)/.68, z/1.53)
  const saddle = soft(x/.49, (h-3.04)/.41, (z+.14)/1.44)
  const nape = soft(x/.34, (h-3.78)/.93, (z-1.23)/.25)
  const bib = soft(x/.36, (h-3.17)/1.35, (z-1.92)/.32)
  const belly = soft(x/.47, (h-1.62)/.35, z/1.23)
  const tuft = soft(x/.14, (h-2.37)/.19, (z+1.69)/.12)

  // Keep the dark mask, picking out the brow, cheek wool and chin.
  const brow = soft(x/.3, (h-4.95)/.12, (z-2.04)/.28)
  const orbit = soft((side-.224)/.112, (h-4.79)/.069, (z-2.06)/.12)
  const cheek = soft((side-.29)/.14, (h-4.53)/.2, (z-1.99)/.21)
  const chin = soft(x/.17, (h-4.375)/.094, (z-2.29)/.21)
  const bridge = soft(x/.095, (h-4.74)/.1, (z-2.29)/.16)
  const ear = soft((side-.214-.23*(h-5.15))/.072, (h-5.15)/.2, (z-1.706)/.066)
  const tip = soft((side-.28)/.1, (h-5.4)/.103, (z-1.65)/.1)

  // The hind socks meet the fleece slightly higher than the front pair.
  const cuff = soft((side-.36)/.24, (h-.74+.02*z)/.31, 0)
  const cream = .39*bib + .24*belly + .46*brow + .31*cheek + .29*tuft
  const warm = .36*ear + .19*bridge + .1*cuff + .12*chin
  const shade = 1 + .34*chin + flank*(.1+.115*locks) - .18*saddle - .21*nape
    - .34*orbit - .29*tip - .26*cuff
  tint.r *= shade + .81*cream + 1.25*warm
  tint.g *= shade + 1.05*cream + .48*warm
  tint.b *= shade + 1.48*cream + .16*warm
}

export function motion(out, time, walk, phase, fast) {
  const pace = walk*(1-fast), bound = walk*fast
  // Lift the chin just before a glance; vary the interval against the idle clip.
  const cue = 1.26*time + .84*Math.sin(.71*time)
  const focus = 1 - .62*pace - .91*bound
  const alert = (.5 + .5*Math.cos(cue+.23))**3 * focus
  const glance = (.5 + .5*Math.cos(cue))**3 * focus * Math.sin(.87*time + 1.3*Math.sin(.39*time))
  // The long neck pitches twice per walk cycle but mostly once per gallop.
  out.pitch = -.024*alert + .023*pace*Math.cos(2*phase-.2)
    - bound*(.032*Math.cos(phase+.15) + .014*Math.cos(2*phase+.08))
  out.yaw = .078*glance - .019*pace*Math.cos(phase+.43)
  out.roll = -.022*glance - .009*pace*Math.cos(phase+.35)
  // Idle already flicks the tip. Let the short tail trail the hips at its base.
  const flick = (.5 + .5*Math.cos(cue-.43))**5 * focus
  out.tail = .036*pace*Math.cos(phase-.65) + .016*flick*Math.sin(3.9*time)
  out.lift = .012*flick + .014*pace*(1 + Math.sin(2*phase-.5))
    + bound*(.036 + .024*Math.sin(phase-.4))
}
