function falloff(a, b = 0, c = 0) {
  return Math.exp(-a*a - b*b - c*c)
}

export default function fox(x, h, z, tint) {
  const side = Math.abs(x)
  // Dark guard hairs along the spine and across the shoulders, copper on the sides.
  const spine = falloff(x/.21, (h-2.34)/.26, z/1.26)
  const shoulder = falloff((z-.86+.34*(2-h))/.27, (h-2)/.43)
  const flank = falloff((side-.41)/.22, (h-1.82)/.45, (z-.2)/1.28)
  const bib = falloff(x/.26, (h-1.56-.55*(z-1.5))/.23, (z-1.5)/.61)
  let value = 1 - .32*spine - .21*shoulder + .12*flank + .27*bib
  let copper = .44*flank + .23*shoulder + .13*bib

  // The scent gland marks the upper brush just beyond its root.
  const gland = falloff(x/.14, (h-2.28)/.13, (z+1.55)/.22)
  const brush = falloff((h-2.17)/.32, (z+2.18)/.42)
  const tip = .5 - .5*Math.tanh((z+2.58+.08*(h-2))/.14)
  value += .43*tip - .44*gland - .27*brush
  const hock = .164*falloff((z+1.245)/.25)
  const sock = .5 - .5*Math.tanh((h-.69-hock)/.16)
  value *= 1 - .49*sock
  copper += sock*(.19 + .52*falloff(h/.15))

  // Follow the inner eye corner down the side of the tapering muzzle.
  const eye = falloff((side-.235)/.085, (h-2.15)/.062, (z-2.2)/.124)
  const tear = falloff((side-.18+.41*(z-2.3))/.047, (h-2.08+.61*(z-2.3))/.053, (z-2.3)/.157)
  const brow = falloff((side-.21)/.114, (h-2.265)/.064, (z-2.21)/.13)
  const cheek = falloff((h-1.97+.16*(z-2.1))/.113, (z-2.1)/.42)
  value *= (1-.61*eye)*(1-.54*tear)*(1+.34*brow+.33*cheek)
  copper += .4*falloff(x/.155, (h-2.21)/.2, (z-2.32)/.22)

  const ear = falloff((side-.424)/.198, (h-2.64)/.16, (z-2.164)/.26)
  const back = falloff((side-.345)/.155, (h-2.49)/.137, (z-2.077)/.17) * (.5+.5*Math.tanh((2.39+.9*(h-2.4)-side-z)/.043))
  const hollow = falloff((side-.38-.42*(h-2.47))/.069, (h-2.47)/.133, (z-2.12)/.12)
  value *= (1 - .68*ear + .29*hollow)*(1 - .7*back)
  tint.r *= value*(1 + .26*copper + .29*hollow)
  tint.g *= value*(1 - .23*copper - .09*hollow)
  tint.b *= value*(1 - .46*copper - .18*hollow)
}

export function motion(out, time, walk, phase, fast) {
  // Point the muzzle, cock the head a moment later, then let the brush settle.
  const cue = 1.53*time + .82*Math.sin(.71*time)
  const attention = 1 - walk*(.54 + .34*fast)
  const side = attention*Math.tanh(2.2*Math.cos(.47*time-.35))
  const listen = Math.exp(3.2*(Math.cos(cue)-1))
  const tilt = Math.exp(3.8*(Math.cos(cue-.23)-1))
  const brush = Math.exp(1.7*(Math.cos(cue-.61)-1))
  const scent = Math.exp(5*(Math.cos(1.74*time+.64*Math.sin(.91*time)+2.3)-1))
  const sniff = attention*scent*(.031+.015*Math.cos(21*time))
  // Either gait can supply the phase as the two clips crossfade.
  const step = walk*Math.max(0,1-2*fast)**2, bound = walk*Math.max(0,2*fast-1)**2
  out.yaw = .113*side*listen + .009*step*Math.sin(phase-.23)
  out.roll = -.063*side*tilt + .006*step*Math.sin(phase-1.14)
  out.pitch = sniff - .023*attention*listen + .009*step*Math.cos(2*phase-.6) + .014*bound*Math.cos(phase-.78)
  out.tail = .076*side*brush + (.043*step+.012*bound)*Math.sin(phase-1.18)
  out.lift = .021*attention*brush + .013*step*Math.cos(2*phase-1.5) + .029*bound*Math.cos(phase-1.66)
}
