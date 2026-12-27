function falloff(a, b = 0, c = 0) {
  return Math.exp(-a*a - b*b - c*c)
}

export default function spottedCow(x, y, h, tint) {
  const side = Math.abs(x)
  // Follow the barrel into the hollow ahead of the hip and the fold behind the foreleg.
  const back = falloff((h-4.64)/.61, x/1.1)
  const flank = falloff((y+1.38-.23*(h-3.3))/.48, (h-3.31)/.61)
  const elbow = falloff((y-1.54-.37*(h-2.2))/.33, (h-2.2)/.54)
  const belly = falloff((h-1.97-.26*x*x)/.61, y/3.2)
  // Soften the saturated pink out to both lobes, below the curved white hairline.
  const skin = Math.max(0, Math.min(1, (1.985+.24*x*x-h)/.195))
  const udder = skin*skin*(3-2*skin)*falloff(((y+1.415)/.84)**4)
  const dewlap = falloff((y-3.23-.63*(h-2.8))/.39, (h-2.8)/.92, x/.5)
  let value = .965 + .06*back - .16*flank - .21*elbow - .14*belly - .19*dewlap
  let warmth = .045 - .044*back + .09*belly + .1*dewlap

  // Dust collects above the hoof wall and on the projecting knees and hocks.
  const joint = falloff((y-2.12)/.32, (h-1.12)/.27) + falloff((y+3)/.33, (h-1.51)/.28)
  const dust = falloff((h-.29-.042*Math.sin(7*x+4*y))/.46) + .57*joint
  value -= .29*dust
  warmth += .29*dust

  // The white blaze narrows from the poll towards the pink nose leather.
  const blaze = falloff(x/Math.max(.14,.19+.09*(h-4)), (y-4.64+.44*(h-4.74))/.56, (h-4.58)/.72)
  const brow = falloff((side-.48)/.19, (y-4.42)/.32, (h-4.68)/.13)
  const cheek = falloff((side-.39)/.23, (y-4.56)/.48, (h-4.06)/.32)
  const ear = falloff((side-.84)/.29, (y-3.96)/.105, (h-4.77+.09*(side-.84))/.16)
  const root = falloff((side-.55)/.16, (y-3.92)/.2, (h-4.75)/.21)
  value += .065*blaze + .19*brow - .27*root - .11*cheek
  warmth += .19*cheek + .12*brow - .04*blaze

  tint.r *= value*(1 + .21*warmth + .81*ear - .08*udder)
  tint.g *= value*(1 - .41*warmth + .15*ear + .79*udder)
  tint.b *= value*(1 - .94*warmth - .07*ear + .44*udder)
}

export function motion(out, time, walk, phase, fast) {
  // The jaw isn't jointed. Let just a little of each sideways grind reach the poll.
  const bout = .5 + .5*Math.sin(.39*time + .53*Math.sin(.47*time))
  const chewing = bout*bout*(1 - .65*walk)
  const bite = 6.21*time + .51*Math.sin(.94*time)
  const grind = chewing*Math.sin(bite)
  const glance = Math.sin(.34*time)*(.5 + .5*Math.sin(.79*time))**3

  // Keep the slow inclination through starts and stops. Only the bite gets smaller.
  const dip = .015*bout*bout + .007*chewing*Math.cos(bite)
  // Soften the rig's regular nod and steady the muzzle over each forefoot.
  out.pitch = dip - .018*Math.sin(2.1*time)
    - .016*walk*Math.sin(2*phase - .65)
  out.yaw = .028*glance + .006*grind + .011*walk*Math.sin(phase - .28)
  out.roll = -.018*glance + .011*grind + .017*walk*Math.sin(phase - .52)
}
