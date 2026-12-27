import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  const air = a.open * a.open, ground = (1 - a.open) ** 2
  const stride = 2 * Math.PI * a.stride, walk = ground * a.walk * moving
  // Cock one eye towards the subject, then settle. Let a dipping neck ease out the tilt.
  const study = (0.5 + 0.5 * Math.sin(1.91 * time + Math.sin(0.73 * time))) ** 7
  const idle = ground * (1 - a.walk) * (1 - moving) / (1 + 18 * a.neck * a.neck)
  a.roll += idle * study * 0.13 * Math.sin(0.87 * time + 0.6) - 0.04 * walk * Math.sin(stride)
  // The long central pair trails the alternating shift of weight between feet.
  a.wag -= 0.042 * walk * Math.sin(stride - 0.23)
  a.tail -= 0.01 * walk * Math.cos(2 * stride - 0.3) + 0.024 * study * idle

  // Accelerate the downstroke and let the wrist fold farther back on recovery.
  const phase = beat * 2 * Math.PI
  a.flap += air * 0.19 * a.hand * Math.sin(phase)
  a.hand += air * 0.14 * a.hand * (1 + 0.4 * Math.cos(phase))
  a.roll -= air * 0.19 * a.bank
  a.wag += air * 0.075 * a.bank
  a.tail -= air * (0.082 + 0.019 * a.flap)

  // At touchdown the tail resets while the body is still nose up. The tip is
  // 1.42 times as far from the body pivot as from the tail joint. Negative X lifts it.
  const t = Math.min(1, Math.max(0, (a.pitch - 0.12 * air) / (0.105 + 0.17 * air)))
  const flare = t * t * (3 - 2 * t)
  a.pitch -= 0.33 * flare * a.pitch
  const excess = 1.42 * a.pitch + a.tail - 0.085
  a.tail -= 0.5 * flare * (excess + Math.hypot(excess, 0.02))
}
