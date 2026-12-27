function bell(t) {
  return Math.exp(-t*t)
}

function rise(t, low, high) {
  const u = Math.max(0, Math.min(1, (t-low)/(high-low)))
  return u*u*(3-2*u)
}

export default function donkey(x, h, z, tint) {
  const side = Math.abs(x)
  // The shoulder stripe bends forward from the withers down each blade.
  const spine = bell(x/.13)*rise(h,2.34,2.79)*(1-rise(z,.82,1.04))
  const blade = rise(h,1.98,2.61)
  const shoulder = bell((z-.74-.16*(2.84-h))/(.06+.04*blade))*blade
  const cross = 1-(1-spine)*(1-shoulder)
  const flank = bell((h-2.27)/.57)*bell((z+.23)/1.29)
  const belly = bell((h-1.6)/.31)*bell(z/1.26)
  const dust = bell((h-.32)/.54)
  const fetlock = bell((h-.31)/.13)

  // Keep the pale eye rings and muzzle; shade the brow and lip edges.
  const brow = bell((side-.235)/.13)*bell((h-3.23)/.092)*bell((z-2.46)/.16)
  const bridge = bell(x/.115)*bell((z-2.65)/.21)*bell((h-3.08)/.25)
  const muzzle = bell((z-2.8)/.23)*bell((h-2.73)/.18)
  const lip = bell((z-2.85)/.21)*bell((h-2.53)/.095)
  const lining = bell((h-3.65)/.18)*bell((z-2.29-.39*(h-3.65))/.088)
  const tip = rise(h,3.69,3.94)

  const value = (1+.11*flank+.09*belly-.64*cross)*(1-.21*dust-.23*fetlock)
    * (1-.32*brow+.16*bridge+.12*muzzle-.26*lip+.28*lining-.55*tip)
  const warm = .095+.22*flank+.26*dust+.42*lining+.1*brow
  tint.r *= value*(1+.34*warm)
  tint.g *= value*(1-.13*warm-.07*lining)
  tint.b *= value*(1-.58*warm+.08*cross+.06*tip)
}

export function motion(out, time, walk, phase, fast) {
  const travel = rise(walk,0,1)
  // Cock the long ears together by tilting the poll during a listening turn.
  const listen = rise(Math.sin(.97*time+.61*Math.sin(.54*time)),.32,.93)*(1-.5*travel)
  const turn = listen*Math.sin(.61*time+.28)
  const breath = Math.sin(1.67*time+.48*Math.sin(.71*time))
  const step = walk*(1-fast), bound = walk*fast
  // Follow the two small nods in Walk. Gallop already has a large neck arc.
  out.pitch = .008*breath*(1-.65*travel)-.026*listen
    + .016*step*Math.cos(2*phase-.8)+.009*bound*Math.cos(phase-.6)
  out.yaw = .079*turn+(.016*step+.005*bound)*Math.sin(phase-.32)
  out.roll = -.032*turn+(.012*step+.004*bound)*Math.cos(phase-.32)

  // The tail hangs close to the rump between short fly swats.
  const fly = 1.39*time+.74*Math.sin(.61*time+1.9)
  const swat = rise(Math.cos(fly),.69,1)*(1-.32*travel)
  out.tail = .112*swat*Math.sin(3.43*fly)+(.03*step+.011*bound)*Math.sin(phase-.9)
  out.lift = .042*swat+.014*step+.033*bound+.012*walk*Math.cos(phase-1.3)
}
