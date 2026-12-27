import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  const free = (1 - a.tuck) * (1 - a.sit)
  const gaze = free / (1 + 16 * (a.head ** 2 + a.neck ** 2) + 3 * a.side ** 2)
  const phase = a.stride * Math.PI * 2, step = gaze * a.walk
  // Let the shoulders rise under a steady poll. The muzzle catches up a little later.
  a.neck += 0.022 * step * Math.sin(2 * phase + 0.64)
  a.head -= 0.012 * step * Math.sin(2 * phase + 0.17)
  a.roll -= 0.005 * step * Math.sin(phase)

  // Idle rumination: a light circular movement transmitted through the jaw.
  const chew = 5.94 * time + 0.33 * Math.sin(1.13 * time)
  const cud = gaze * (1 - a.walk) * (0.5 + 0.5 * Math.sin(0.53 * time + 0.8 * Math.sin(0.29 * time)))
  a.head += 0.012 * cud * Math.sin(chew)
  a.roll += 0.009 * cud * Math.cos(chew)

  // Draw the hanging tail back before sweeping the switch across a flank.
  const sweep = 0.81 * time + 0.72 * Math.sin(0.26 * time)
  const flick = free * (0.5 + 0.5 * Math.cos(sweep)) ** 19
  a.tail -= 0.13 * flick + 0.022 * free * a.walk
  a.wag += 0.28 * flick * Math.sin(6 * sweep - 0.5)
}
