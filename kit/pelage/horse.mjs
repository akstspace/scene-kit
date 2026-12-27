function falloff(a, b = 0, c = 0) {
  return Math.exp(-a*a - b*b - c*c)
}

export default function horse(x, h, z, tint) {
  const side = Math.abs(x)
  // The shoulder blade slopes back towards the withers. Follow the fold
  // behind it and the hollow where the barrel meets the hindquarter.
  const blade = z-1.29+.48*(h-2.67)
  const shoulder = falloff(blade/.32, (h-2.68)/.65, (side-.53)/.29)
  const elbow = falloff((blade+.42)/.21, (h-2.35)/.48)
  const haunch = falloff((z+1.22+.27*(h-2.71))/.48, (h-2.71)/.65, (side-.65)/.3)
  const flank = falloff((z+.55-.29*(h-2.8))/.27, (h-2.8)/.45)
  const barrel = falloff(z/1.09, (h-2.69)/.59)
  const dapple = Math.sin(9*z+4*h+3*x)*Math.sin(11*h-4*z+Math.sin(6*x))
  let value = 1+.21*shoulder+.24*haunch-.23*elbow-.22*flank+barrel*(.09+.066*dapple)

  const neck = falloff((h-1.68-.98*z)/.25, (z-1.92)/.63)
  const mane = falloff((h-2.7-.71*z)/.17, (z-1.86)/.86, (side-.19)/.19)
  const dock = falloff((z+1.71)/.32, (h-3.19)/.29, x/.27)
  value *= 1+.17*neck-.44*mane-.38*dock

  // Preserve the pale brow above the dark lid and shade into the nose leather.
  const orbit = falloff((side-.24)/.102, (h-4.138+.15*(z-2.92))/.067, (z-2.92)/.107)
  const brow = falloff((side-.27)/.12, (h-4.238)/.055, (z-2.91)/.14)
  const cheek = falloff((side-.3)/.13, (h-3.87)/.23, (z-2.7)/.24)
  const muzzle = falloff((z-3.32-.62*(h-3.62))/.23, (h-3.62)/.28)
  const ear = falloff((side-.224-.2*(h-4.6))/.066, (h-4.59)/.13, (z-2.61)/.06)
  const tip = falloff((h-4.81)/.088, (z-2.68)/.1, (side-.26)/.095)
  value *= 1-.69*orbit+.2*brow+.17*cheek-.49*muzzle-.26*ear-.48*tip

  // Bay points rise higher behind, fading over the hocks and knees.
  const legs = falloff((side-.41)/.29)*(falloff((h-.47)/.94, (z+1.75)/.49) + falloff((h-.44)/.83, (z-1.31)/.47))
  const fetlock = falloff((h-.43-.055*z)/.15)
  value *= 1-.54*legs-.14*fetlock
  const warmth = .1*barrel+.08*(shoulder+haunch+neck)+.26*ear-.29*legs-.14*muzzle
  tint.r *= value*(1+.43*warmth)
  tint.g *= value*(1-.28*warmth)
  tint.b *= value*(1-.86*warmth)
}

export function motion(out, time, walk, phase, fast) {
  const step = walk*(1-fast), run = walk*fast
  // A quiet breath and an occasional glance with a slight tilt at the poll.
  const breath = Math.sin(1.38*time+.43*Math.sin(.57*time))
  const listen = .86*time+.84*Math.sin(.31*time)
  const alert = Math.exp(3.2*(Math.cos(listen)-1))*(1-.64*step-.91*run)
  const glance = alert*Math.sin(.49*time+1.1)

  // Follow the two forefoot contacts at walk. Gallop already pitches the
  // body strongly once per stride, so steady the muzzle through suspension.
  out.pitch = (.011-.006*run)*breath-.023*alert+.014*step*Math.sin(2*phase-.3)-.018*run*Math.cos(phase-.27)
  out.yaw = .061*glance-.014*step*Math.cos(phase+.26)
  out.roll = -.016*glance+.011*step*Math.cos(phase-.39)+.005*run*Math.sin(phase)

  // The dock leads the authored sweep of Tail4; lift it for a fly swish.
  const sweep = 1.24*time+.83*Math.sin(.53*time)-1.4
  const flick = Math.exp(9*(Math.cos(sweep)-1))*(1-.35*step-.75*run)
  out.tail = .075*flick*Math.sin(6.6*time+.4)-(.027*step+.012*run)*Math.sin(phase+.81)
  out.lift = .038*flick+step*(.019+.013*Math.sin(2*phase-.6))+run*(.025+.021*Math.sin(phase-.5))
}
