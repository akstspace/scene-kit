function bell(t) {
  return Math.exp(-t*t)
}

export default function zebra(x, y, h, tint) {
  const side = Math.abs(x)
  // Follow the rise from the saddle to the withers, then up the mane.
  const ridge = 4.86 + .58*Math.max(0, y-.5)
  const crest = bell((h-ridge)/.44)*bell(side/.63)
  const flank = bell((h-3.86)/.84)*bell(y/2.7)
  const belly = bell((h-2.7)/.63)*bell(y/1.69)
  const chest = bell((y-2.43)/.58)*bell((h-3.19)/.88)

  // Ochre dust collects above the hoof and thins up the cannon bone.
  const dust = bell((h-.41)/1.07)
  const fetlock = bell((h-.68)/.25)
  const hoof = bell(h/.25)

  // The face slopes down and forward. Soften the last pale bars where
  // they meet the black muzzle, leaving a lighter roll over the nostrils.
  const reach = y-.7*(h-5.21)
  const muzzle = bell((reach-4.8)/.29)*bell((h-5.23)/.55)
  const nose = bell((y-5.05)/.145)*bell((h-5.22)/.12)
  const lip = bell((h-5.08)/.12)*bell((y-4.91)/.31)
  // Carry the eye mask down the narrowing cheek toward the bridge.
  const cheek = y-4.023
  const orbit = bell((side-.46+.38*cheek)/.22)*bell(cheek/.44)*bell((h-6.06+.53*cheek)/.21)
  const ear = bell((side-.51)/.16)*bell((y-3.98)/.2)
  const lining = ear*bell((h-6.81)/.13)
  const tip = ear*bell((h-7.01)/.11)

  const value = (1.03-.23*crest-.1*flank+.09*belly-.13*chest)
    * (1-.18*dust-.16*fetlock-.34*hoof)
    * (1-.57*muzzle+.5*nose-.16*lip-.86*orbit+.25*lining-.39*tip)
  const warm = .04+.12*flank+.14*chest+.35*dust+.31*lining+.1*orbit
  tint.r *= value*(1+.21*warm)
  tint.g *= value*(1-.28*warm-.06*lining)
  tint.b *= value*(1-.75*warm+.08*crest+.09*muzzle)
}

export function motion(out, time, walk, phase, fast) {
  // A watchful lift leads the sideways glance. The poll tilts last.
  const scan = .56*time + .36*Math.sin(.74*time) + .45
  // The rig blends walk in ~55 ms. Carry a glance through sudden stops.
  const alert = (.78+.22*Math.cos(.41*time))*(1-.12*walk)
  const lift = alert*Math.sin(scan+.13)**8
  const glance = alert*Math.sin(scan)**9
  const tilt = alert*Math.sin(scan-.1)**9

  // The long neck already nods twice per stride. Counter some of the
  // vertical and lateral travel at the eyes while the shoulders rise.
  out.pitch += -.013*Math.sin(2.1*time) - .033*lift + .012*walk*Math.cos(2*phase)
  const steady = (.038+.011*Math.cos(.8*time))*Math.sin(1.4*time)
  // The auto-rig subtracts yaw from rotation about bind-space Z.
  out.yaw += steady - .073*glance - .014*walk*Math.sin(phase-.24)
  out.roll += .016*tilt + .006*walk*Math.sin(phase-.4)
}
