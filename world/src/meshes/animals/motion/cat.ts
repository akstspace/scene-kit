import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  const phase = a.stride * Math.PI * 2, folded = 1 - (1 - a.sit) * (1 - a.tuck)
  const pace = moving * moving * (3 - 2 * moving)
  const travel = a.walk * pace * (1 - folded)

  // Reach forward over the planting forepaw. Counter-rotate the head to keep the gaze level.
  // Combine the twice-per-stride body rise and neck pitch in beastPose at the head pivot.
  const rise = Math.sin(2 * phase + 0.38)
  const reach = travel * (0.05 + 0.055 * rise)
  const listen = (1 - pace) * (0.5 + 0.5 * Math.sin(1.06 * time + 0.7 * Math.sin(0.39 * time))) ** 8
  const stretch = (reach + 0.027 * listen) / (1 + 5 * a.side ** 2 + 3 * a.head ** 2)
  a.neck += stretch
  a.head -= stretch
  a.roll += 0.054 * listen * Math.sin(1.61 * time) - 0.005 * travel * Math.sin(phase)

  // A folded tail stays close to the haunch. A brief flick breaks up the slow sweep.
  const flick = (0.5 + 0.5 * Math.cos(0.91 * time + 0.74 * Math.sin(0.43 * time))) ** 12
  const sweep = 0.07 * flick * Math.sin(6.7 * time) - 0.03 * travel * Math.sin(phase - 0.6)
  a.wag += sweep - a.wag * (0.38 + 0.33 * folded)
}
