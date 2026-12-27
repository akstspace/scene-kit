import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  const phase = beat * 2 * Math.PI, air = a.open * a.open * (3 - 2 * a.open)
  const ground = (1 - air) * (1 - a.sit) * (1 - a.tuck), hop = moving * ground
  // Use the neck bend to fade through the start of a peck and its follow-through.
  const free = 1 / (1 + 24 * a.neck ** 2 + 8 * a.head ** 2 + (feeding ? 8 * a.neck ** 4 : 0))

  // Cock the head briefly to inspect a seed with one eye, then flick the tail up.
  const scan = 3.7 * time + 1.15 * Math.sin(time * 1.51)
  const idle = ground * (1 - moving) * free ** 2
  const cock = idle * (0.5 + 0.5 * Math.sin(scan)) ** 11
  a.roll += 0.115 * cock * Math.sin(time * 1.76 + 0.4)
  a.neck += 0.048 * cock
  a.head -= 0.036 * cock // counter the neck's 3/4 rotation to preserve the line of sight
  a.tail -= 0.09 * idle * (0.5 + 0.5 * Math.sin(scan - 0.75)) ** 14

  // Both feet touch at half a turn. Absorb the landing and keep the bill nearly level.
  const load = (0.5 - 0.5 * Math.cos(phase - 0.52)) ** 5
  a.sink += 0.031 * high * hop * load
  a.head += 0.097 * free * hop * Math.sin(phase + 0.6)
  a.tail -= 0.1 * hop * Math.sin(phase + 0.17)

  // Faster power stroke, primaries trailing the wrist more on recovery.
  a.flap -= 0.046 * air * Math.sin(2 * phase)
  a.hand -= 0.084 * air * (0.5 + 0.5 * Math.cos(phase)) ** 2
  // Keep the eye line steadier through banking turns and the landing flare.
  a.head += 0.12 * air * Math.tanh(a.pitch - 0.75 * a.neck - a.head)
  a.roll -= 0.18 * air * a.bank
}
