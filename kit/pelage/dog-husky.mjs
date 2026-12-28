function fade(a,b,x) {
  const t = Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
const bell = (d,width) => Math.exp(-(d*d)/(width*width))

export default function husky(x,h,z,tint) {
  const a = Math.abs(x), white = fade(.075,.29,tint.g), dark = 1-white
  // The silver undercoat rises over the ribs and drops again at the haunch.
  const coat = dark*fade(1.81,1.38,z)*fade(.59,1.23,h)
  const plume = fade(-.94,-1.17,z)*fade(1.94,2.28,h)
  const spine = bell(a,.19)*fade(1.74,2.23,h)*(1-plume)
  const flank = bell(h-1.39-.35*bell(z-.12,.6),.32)*fade(.19,.38,a)*fade(1.18,.54,z)
  const ruff = bell(z-1.35-.42*(h-2.1),.28)*bell(h-2.12,.58)
  const silver = coat*(.47*fade(.12,.43,a)+.61*ruff-.32*spine+plume*(.23+.82*fade(2.72,3.09,h)))
  const ear = fade(2.84,2.96,h)*fade(.14,.21,a)*fade(1.66,1.78,z)
  const lining = ear*white*bell(h-3.015,.117)
  // The white cuffs end higher on the hind legs. Shade the backs of the hocks.
  const fore = fade(-.4,.4,z)
  const sock = white*fade(.015,.18,h)*fade(1.04-.18*fore,.63-.15*fore,h)
  const leading = fade(-.12,.12,z+1.04-2.1*fore)
  const light = 1+silver-.36*ear*dark+sock*(.31*leading-.12)+.13*white
  const bib = fade(1.02,1.63,z+.16*(2-h))*fade(2.54,2.26,h)*fade(.48,.16,a)
  const snow = Math.max(bib,plume*fade(2.55,2.96,h),.86*white)
  const pale = snow+(1-snow)*(.48*flank+.32*ruff)
  const steel = fade(1.45,2.14,h)*fade(1.76,1.26,z)*dark
  const value = light*(1-.52*steel)*(1+.63*pale)
  tint.r = tint.r*value*(1.025-.067*dark+.08*lining)+.12*pale
  tint.g = tint.g*value*(1-.15*lining)+.128*pale
  tint.b = tint.b*value*(1.14+.14*dark-.24*lining-.07*sock)+.14*pale

  // Taper the cap between arched brows and sweep the eye rims toward the temples.
  const face = .87*fade(1.54,1.83,z)*fade(2.23,2.42,h)*fade(2.93,2.83,h)
  if (!face) return
  const u = .5*(a+2.17-z), v = h-2.683-.12*(u-.205)
  const radius = Math.hypot((u-.205)/.065,v/.046)
  // The white mask meets a much finer margin under the eye. Carry the
  // darker pigment across the upper lid into the outer corner only.
  const rim = (.83*bell(radius,1.54)+.25*bell(radius-1,.43))*(.51+.49*fade(-.061,.012,v))
  const temple = bell(u-.32,.108)*bell(v-.024,.057)
  const brow = fade(2.79,2.59,h-.121*bell(u-.186,.112))
  const bar = bell(a,.036+.084*fade(2.64,2.88,h))*fade(2.59,2.74,h)*fade(2.29,2.08,z)
  const cheek = fade(1.67,1.96,z+.05*bell(h-2.47,.12))
  const mask = brow*cheek*(1-bar)*(1-rim)*(1-.84*temple)
  tint.r += face*(.026+.662*mask-tint.r)
  tint.g += face*(.029+.66*mask-tint.g)
  tint.b += face*(.038+.641*mask-tint.b)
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
