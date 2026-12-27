import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  // Follow the eased pose through the start and end of a peck, including the recovery after feeding stops.
  const ground = (1 - a.sit) * (1 - a.tuck) * (1 - a.open)
  const bend = Math.min(1, Math.max(0, (a.neck - 0.34) / 0.5)), lean = Math.min(1, Math.max(0, -a.pitch / 0.29))
  const peck = ground * bend * bend * (3 - 2 * bend) * lean * lean * (3 - 2 * lean) * (1 - a.walk)
  const phase = a.stride * Math.PI * 2, step = phase * 2 - 0.5, walk = ground * a.walk * moving
  // The head darts ahead at footfall, then slows while the body catches up. Counter the neck joint and body roll.
  const reach = 0.095 * walk * (Math.cos(step) - 0.32 * Math.sin(2 * step))
  const rest = ground * (1 - a.walk) * (1 - peck)
  const glance = rest * (0.5 + 0.5 * Math.sin(1.67 * time + 0.9 * Math.sin(0.71 * time))) ** 9
  a.neck += reach + 0.038 * glance + 0.105 * peck
  a.head -= 0.75 * reach + 0.0285 * glance + 0.14 * peck
  a.roll += 0.066 * glance * Math.sin(time * 2.16) - 0.041 * walk * Math.sin(phase)
  // Fold at the hocks and tip the breast towards the ground. The fan lags behind the rocking pelvis.
  const load = Math.min(1, Math.max(0, (a.step / high - 0.95) / 0.51))
  a.pitch -= peck * (0.525 + 0.91 * a.pitch)
  a.sink += high * (0.17 * peck + 0.05 * walk * load * load + 0.004 * rest * Math.sin(3.21 * time))
  a.tail += 0.13 * peck + 0.026 * walk * Math.sin(step - 0.7) - 0.033 * glance
  a.wag -= 0.043 * walk * Math.sin(phase - 0.45)
}
