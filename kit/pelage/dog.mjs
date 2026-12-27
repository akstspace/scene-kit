function fade(a, b, v) {
  const t = Math.max(0, Math.min(1, (v-a)/(b-a)))
  return t*t*(3-2*t)
}

function spot(x, y, z) {
  const f = Math.max(0, 1-x*x-y*y-z*z)
  return f*f
}

// Red Shiba: keep the existing cream urajiro on the chin, chest and curled tail.
export default function dog(x, h, z, tint) {
  x = Math.abs(x)
  // The tail curls forward over the rump, clear of the dark guard hairs.
  const back = fade(-1.1,-.56,z)*fade(1.7,1.15,z)*fade(1.76,2.21,h)*fade(2.39,2.18,h)
  const ridge = back*fade(.38,.04,x)
  const ruff = spot(x/.6,(h-2.02)/.64,(z-1.81)/.43)
  const cheek = spot((x-.27)/.32,(h-2.47)/.24,(z-2.1)/.32)
  const brow = spot((x-.192)/.125,(h-2.81)/.077,(z-2.069)/.13)
  const socket = spot((x-.22)/.163,(h-2.707)/.107,(z-2.087)/.16)
  const muzzle = fade(2.14,2.34,z)*fade(2.47,2.61,h)
  const ear = fade(2.81,2.97,h)*fade(.14,.28,x)
  const bowl = spot((x-.32)/.135,(h-2.97)/.126,(z-1.945)/.095)

  // The cream runs higher on the inside of the forearms and hocks.
  const leg = fade(1.28,.85,h)*fade(.025,.19,h)
  const sock = leg*fade(.51,.28,x)*fade(z > 0 ? .98 : .77,.32,h)
  const cream = .39*ruff + .37*cheek + .29*sock
  const russet = .19*back + .14*ear + .14*leg
  const dark = 1 - .33*ridge - .53*socket - .29*muzzle - .28*ear - .14*bowl
  tint.r *= dark*(1 + russet + cream + .62*brow)
  tint.g *= dark*(1 - .22*russet + .68*cream + .9*brow - .27*bowl)
  tint.b *= dark*(1 - .47*russet + .43*cream + 1.5*brow - .19*bowl)
}

export function motion(out, time, walk, phase, fast) {
  // A small head cock, then a short wag of the tightly curled brush.
  const rhythm = .97*time + .51*Math.sin(.69*time)
  const alert = .5 + .5*Math.cos(rhythm), idle = 1-walk
  const listen = idle * alert**8, sniff = idle * (1-alert)**10
  const turn = listen * Math.sin(.43*time + .7)
  const wag = idle * (.5 + .5*Math.cos(rhythm - .34))**9
  const trot = walk*(1-fast), bound = walk*fast
  out.pitch = sniff*(.031 + .009*Math.sin(24*time)) - .014*listen
    + .009*trot*Math.sin(2*phase-.6) + .014*bound*Math.sin(phase-.42)
  out.yaw = .045*turn + .011*trot*Math.sin(phase+.24)
  out.roll = -.054*turn - .009*trot*Math.sin(phase-.3)
  out.tail = .104*wag*Math.sin(10.4*time + .65*Math.sin(2.3*time))
    + (.061*trot + .025*bound)*Math.sin(phase-.78)
  out.lift = .012*wag + .009*trot*Math.sin(2*phase-1.1) + .016*bound*Math.sin(phase-.91)
}
