function ramp(t) {
  t = Math.max(0, Math.min(1, t))
  return t*t*(3-2*t)
}

// Rounded locks about jittered centres. The jitter stays below half a cell,
// so every centre within the unit cutoff lies in the neighbouring cells.
function locks(x, y, h) {
  const a = Math.round(x), b = Math.round(y), c = Math.round(h)
  let d = 1
  for (let i=a-1; i<=a+1; i++) for (let j=b-1; j<=b+1; j++) for (let k=c-1; k<=c+1; k++) {
    let n = Math.imul(i,73856093) ^ Math.imul(j,19349663) ^ Math.imul(k,83492791)
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
    n ^= n >>> 16
    const u = x-i + .003*((n & 255)-127.5), v = y-j + .003*(((n >>> 8) & 255)-127.5)
    const w = h-k + .003*(((n >>> 16) & 255)-127.5)
    d = Math.min(d, u*u + v*v + w*w)
  }
  return Math.exp(-4*d)
}

export default function sheep(x, y, h, tint) {
  const side = Math.abs(x), cuff = .99 + .2*ramp((y+1.3)/2)
  const leg = 1-ramp((h-cuff+.05)/.21)
  const face = ramp((y-2.32+.18*(h-4))/.24)*ramp((h-2.95)/.29)
  const ear = ramp((side-.32)/.1)*ramp((h-3.98)/.15)*ramp((y-1.72)/.2)*(1-ramp((y-2.36)/.14))
  const hair = Math.max(face,ear,leg)

  // Longer, warmer locks collect dust low on the belly and breech.
  const low = 1-ramp((h-1.28+.12*Math.sin(4*y+x))/1.61)
  const clump = hair < 1 ? locks(1.43*x,1.58*y,1.32*h) : 0
  const curl = hair < 1 ? locks(2.84*x+.32*Math.sin(5*y), 2.71*y+.38*Math.sin(4*h+x), 2.48*h+.7*clump) : 0
  const dust = .68*low + .24*ramp(-y-1.28) + .21*(1-clump)
  const wool = .83 + .23*curl + .1*clump - .19*dust

  const bridge = face*Math.exp(-32*x*x-5*(h-3.84)**2)
  const cheek = face*ramp((side-.2)/.19)*Math.exp(-16*(h-3.54)**2-10*(y-2.82)**2)
  const muzzle = face*ramp((y-3.03)/.4)
  const shin = leg*ramp((h-.15)/.36)*(1-ramp((h-cuff+.35)/.31))*(.48+.52*ramp((side-.57)/.36))
  const short = 1.02 + .48*bridge + .32*cheek + .29*shin + .19*ear - .23*muzzle
  const shade = wool + hair*(short-wool)
  tint.r *= shade*(1 + .12*hair + .33*ear + .14*shin)
  tint.g *= shade*(.954 - .07*dust*(1-hair) - .09*ear)
  tint.b *= shade*(.86 - .16*dust*(1-hair) + .08*muzzle - .11*shin)
}

export function motion(out, time, walk, phase, fast) {
  // Lift the poll for a listening pause, turning one ear towards the flock.
  const cue = .97*time + .52*Math.sin(.63*time+.8) + .43*Math.sin(.347*time-.9)
  const listen = ramp((Math.sin(cue)-.45)/.45)
  // Keep the glance on the film clock through rapid starts and stops.
  const turn = listen*Math.cos(.42*time-.65)
  // Small lateral motion from chewing the cud subsides during a glance.
  const chew = (1-listen)*(.6+.4*Math.cos(1.74*time))*(1-.45*walk)
  const jaw = 6.05*time + .51*Math.sin(1.34*time)
  // Dampen the rig's regular idle swing and steady the muzzle over each footfall.
  out.pitch += .009*chew*Math.sin(jaw) - .041*listen - .015*Math.sin(2.1*time)
    + walk*(.009*Math.cos(2*phase) - .018*Math.sin(2*phase))
  // The auto rig subtracts yaw about bind-space Z (down).
  out.yaw += .034*Math.sin(1.4*time) - .07*turn - .009*walk*Math.sin(phase-.22)
  out.roll += .016*turn + .005*chew*Math.cos(jaw) + .005*walk*Math.sin(phase-.64)
}
