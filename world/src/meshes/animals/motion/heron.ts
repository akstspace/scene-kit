import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  // Long pauses at the water's edge, then lean in and sight along the bill.
  const free = (1 - a.open) * (1 - a.tuck) * (1 - a.sit), step = a.walk * free
  const scan = time * 0.68 + 1.2 * Math.sin(time * 0.29)
  // The actual pitch eases into and out of feeding, unlike the request flag.
  const peer = (free - step) * (0.5 - 0.5 * Math.cos(scan)) ** 7 / (1 + 32 * a.pitch * a.pitch)
  const breath = (free - step) * Math.sin(time * 1.66 + 0.4 * Math.sin(scan))

  // Two short reaches per stride. Soften the body's rise between footfalls
  // and counter its yaw and roll so the eyes stay on the same spot.
  const phase = a.stride * Math.PI * 2, weight = Math.sin(phase), sway = step * weight
  const reach = 0.09 * peer + 0.008 * breath + 0.055 * step * Math.cos(2 * phase - 0.25)
  a.sink += high * (0.004 * peer + 0.021 * sway * weight)
  // Bank just past level towards the planted leg (right foot first).
  a.bank -= 0.066 * sway
  a.side += 0.04 * sway
  a.roll += 0.04 * peer * Math.sin(time * 0.41) + 0.016 * sway

  // Neck and nape contribute 0.45 + 0.35. Only soften excess upward
  // compensation when the neck reaches down and the head tips back. A
  // directed gaze turns both the same way, so it keeps its target angle.
  const down = Math.min(1, Math.max(0, a.neck * 10))
  const lift = Math.max(0, -a.head - 0.8 * a.neck)
  a.neck += reach
  a.head += free * down * down * (3 - 2 * down) * lift * lift / (0.05 + lift) - 0.8 * reach
}
