const oval = (u, v, w = 0) => Math.exp(-u*u - v*v - w*w)

export default function bull(x, h, z, tint) {
  const a = Math.abs(x)
  // Follow the scapula down and forward, then the round of the haunch.
  const blade = z - 1.77 + .38*(h-3.15)
  const shoulder = oval(blade/.43, (h-3.15)/.95, (a-1.06)/.47)
  const triceps = oval((z-1.5)/.37, (h-2.44)/.63, (a-1.18)/.39)
  const girth = oval((z-.98+.16*(h-2.7))/.29, (h-2.69)/.78, (a-.95)/.53)
  const thigh = oval((z+1.79+.31*(h-3.25))/.55, (h-3.25)/1.07, (a-1)/.45)
  const flank = oval((z+.96)/.36, (h-3.38)/.62, (a-.84)/.46)
  const ribs = oval(z/1.16, (h-3.17-.22*z)/.97, (a-.86)/.52)
  const throat = oval((z-3.13)/.68, (h-2.85-.24*(z-3))/.38)
  const crest = oval((z-2.63)/.94, (h-4.2)/.52)
  const muscle = .32*shoulder + .26*triceps + .33*thigh - .23*girth - .22*flank

  // Main_Light spans the ear cups, orbital hair and tail switch.
  const ear = oval((a-.94)/.26, (h-4.03-.36*(a-.94))/.105, (z-3.81)/.084)
  const socket = oval((a-.58)/.19, (h-3.82)/.137, (z-4.33)/.21)
  const brow = oval((a-.48)/.25, (h-4.05)/.14, (z-4.33)/.25)
  const bridge = oval(a/.21, (h-3.82)/.61, (z-4.6+.54*(h-3.82))/.32)
  const cheek = oval((a-.5)/.21, (h-3.36)/.3, (z-4.1)/.34)
  const lip = oval(a/.42, (h-3.08)/.31, (z-4.83)/.25)
  const face = .32*brow - .39*socket + .23*bridge + .21*cheek + .43*lip
  const tuft = oval(x/.19, (h-1.89)/.46, (z+2.9)/.24)

  // Dark cannons with a narrow lighter line over each extensor tendon.
  const legs = oval((h-.82)/.84, (a-.68)/.44)
  const tendon = oval((z-2.05)/.12, (h-1.14)/.74) + oval((z+2.35+.24*(h-.8))/.11, (h-.9)/.64)
  const lay = .042*Math.sin(5*h + 1.7*z + Math.sin(3*x-z))*Math.sin(3*z-2*x)
  const value = muscle + face + lay + .19*ribs - .23*throat - .16*crest - .25*legs + .23*tendon
  const warm = .36*ear + .15*lip + .085*ribs + .07*thigh + .055*legs + .17*tuft
  const u = Math.max(0, Math.min(1, (h-.5)/.27)), coat = u*u*(3-2*u)
  tint.r *= 1 + coat*(value + warm)
  tint.g *= 1 + coat*(value - .13*ear)
  tint.b *= 1 + coat*(value - .58*warm + .045*shoulder)
}

export function motion(out, time, walk, phase, fast) {
  // A slow inspection, turning the horns together, then settling back.
  const watch = .5 + .5*Math.sin(1.19*time + .74*Math.sin(.63*time))
  const look = watch**4 * (1-.62*walk-.27*walk*fast) * Math.sin(.47*time + 1.1)
  const breath = Math.sin(1.72*time + .57*Math.sin(.81*time))
  const step = walk*(1-fast), run = walk*fast
  // Two forefoot loads per walk, one grouped impact in the gallop.
  out.pitch = .014*breath*(1-.66*walk) - .025*look*look
    - .016*step*Math.cos(2*phase-.36) + .019*run*Math.cos(phase+.64)
  out.yaw = .067*look + .014*step*Math.sin(phase-.54)
  out.roll = -.018*look - .019*step*Math.cos(phase-.39) + .006*run*Math.sin(phase)
  // The distal tail already sweeps widely in Idle. Let the root follow.
  const flick = (.5 + .5*Math.sin(1.48*time + .72*Math.sin(.86*time)))**8
  out.tail = .068*flick*Math.sin(5.3*time)*(1-.72*walk) + .031*walk*Math.sin(phase-.76)
  out.lift = .023*flick*(1-walk) + .011*step*(1-Math.cos(2*phase)) + .014*run*Math.sin(phase-.3)
}
