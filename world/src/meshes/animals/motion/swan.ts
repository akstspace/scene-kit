import type { Act } from '../moves'

/** Slow alternating strokes, with the eyes steady above the roll of the body. */
export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  const afloat = (1 - a.open) * (1 - a.sit) * (1 - a.tuck) / (1 + (4 * a.pitch) ** 4)
  // Follow the continuous pose into and out of a dip, preen or directed look.
  const free = afloat / (1 + (3 * (a.head + a.neck)) ** 4 + (1.7 * a.side) ** 4)
  const wave = 1.43 * time + 0.57 * Math.sin(0.73 * time)
  const stroke = 2.6 * time + 2 * Math.PI * beat + 0.36 * Math.sin(time * 0.89)
  const cruise = moving * moving * (3 - 2 * moving)
  const drive = cruise * (0.68 + 0.32 * Math.sin(0.84 * time))
  const push = drive * Math.sin(2 * stroke - 0.48)
  const pitch = afloat * (0.009 * Math.cos(wave) + 0.004 * push)
  const stride = 2 * Math.PI * a.stride, step = a.walk * Math.sin(stride)
  // The shared bird pose adds a walking bounce, bank and yaw. Roll gently
  // against the yaw so it doesn't sweep the long neck from side to side.
  const bank = afloat * (0.005 * Math.sin(wave) + 0.009 * drive * Math.sin(stroke) - 0.018 * step)
  a.bank += bank - afloat * 0.05 * step
  a.pitch += pitch
  a.sink += high * afloat * (0.009 * Math.cos(wave - 0.7) + 0.003 * push - 0.025 * a.walk * Math.cos(stride) ** 2)
  a.wag += afloat * drive * 0.021 * Math.sin(stroke - 0.85)

  const inspect = (1 - 0.74 * cruise) * (0.5 + 0.5 * Math.sin(0.68 * time + 0.51 * Math.sin(time))) ** 6
  const reach = free * (0.023 * cruise + 0.057 * inspect + 1.4 * pitch)
  a.neck += reach
  a.head += free * (pitch + 0.04 * inspect) - reach
  a.side += free * (0.035 * step + 0.061 * inspect * Math.sin(0.36 * time))
  a.roll -= free * 0.92 * bank
}
