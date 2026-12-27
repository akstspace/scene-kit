function fade(a,b,x) {
  const t = Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
const bell = (d,width) => Math.exp(-(d*d)/(width*width))

export default function husky(x,h,z,tint) {
  const a = Math.abs(x), white = fade(.075,.29,tint.g), dark = 1-white
  // Silver guard hairs spread down the flanks from a narrow charcoal saddle.
  const coat = dark*fade(1.81,1.38,z)*fade(.59,1.23,h)
  const plume = fade(-.94,-1.17,z)*fade(1.94,2.28,h)
  const spine = bell(a,.19)*fade(1.74,2.23,h)*(1-plume)
  const ruff = bell(z-1.27-.42*(h-2.1),.29)*bell(h-2.12,.54)
  const silver = coat*(.62*fade(.12,.43,a)+.49*ruff-.27*spine+plume*(.23+.82*fade(2.72,3.09,h)))

  // Follow each sloping eye socket, leaving a tapered dark bar between the brows.
  const face = fade(1.72,1.89,z)*fade(2.37,2.59,h)
  const u = .5*(a+2.17-z)
  const lid = bell(u-.221,.095)*bell(h-2.684-.13*(u-.205),.053)
  const brow = bell(u-.17,.087)*bell(h-2.785,.061)
  const bar = bell(a,.04+.09*fade(2.67,2.91,h))*bell(h-2.77,.16)
  const mask = face*(.71*brow-.56*lid-.37*bar+.25*white*fade(2.67,2.58,h))
  const ear = fade(2.84,2.96,h)*fade(.14,.21,a)*fade(1.66,1.78,z)
  const lining = ear*white*bell(h-3.015,.117)

  // The white cuffs end higher on the hind legs. Shade the backs of the hocks.
  const fore = fade(-.4,.4,z)
  const sock = white*fade(.015,.18,h)*fade(1.04-.18*fore,.63-.15*fore,h)
  const leading = fade(-.12,.12,z+1.04-2.1*fore)
  const light = 1+silver+mask-.36*ear*dark+sock*(.31*leading-.12)+.13*white
  tint.r *= light*(1.025-.067*dark+.08*lining)
  tint.g *= light*(1-.15*lining)
  tint.b *= light*(1.14+.14*dark-.24*lining-.07*sock)
}

export function motion(out, time, walk, phase, fast) {
  // Fade stride offsets to zero where the dominant clip can change phase.
  const step = walk*(1-fast), sprint = walk*fast
  const pace = step*fade(.5,0,fast), run = sprint*fade(.5,1,fast)
  // Turn to listen, then tip the ears and raise the curled brush a beat later.
  const cue = 1.16*time+.55*Math.sin(.73*time+.4)+.23*Math.sin(.44*time)+.48
  const side = Math.sin(.67*time+.74), attention = 1-.7*step-.92*sprint
  const glance = attention*fade(.32,.96,Math.sin(cue))
  const follow = attention*fade(.32,.96,Math.sin(cue-.24))
  // Partial gaze stabilization: Walk dips twice per stride, Gallop only once.
  const sway = Math.cos(phase), bank = Math.cos(phase+.8)
  out.pitch = .026*glance+.006*attention*Math.sin(2.43*time)-
    .026*pace*Math.cos(2*phase+.11)-.056*run*Math.sin(phase-.19)
  out.yaw = .091*glance*side-.004*pace*sway-.01*run*bank
  out.roll = -.078*follow*side+.016*pace*sway+.022*run*bank
  out.tail = -.042*follow*side+.027*pace*Math.sin(phase-.42)+.021*run*Math.sin(phase+.16)
  out.lift = .054*follow-.017*pace*Math.sin(2*phase-.42)-run*(.055+.027*Math.cos(phase+.36))
}
