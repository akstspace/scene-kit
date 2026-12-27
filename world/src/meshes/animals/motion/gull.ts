import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  const air = a.open * a.open * (3 - 2 * a.open), land = 1 - air
  const step = a.stride * 2 * Math.PI, wing = beat * 2 * Math.PI
  const walk = land * a.walk, paddle = land * moving * (1 - a.walk)
  // Follow the bend itself as the gull looks down or feeds, even after the cue ends.
  const free = 1 / (1 + ((feeding ? 2.4 : 2.1) * a.neck) ** 6 + (3 * a.head) ** 4 + (1.7 * a.side) ** 4)
  const rest = land * (1 - moving) * (1 - a.walk) * free
  const scan = time * 0.93 + 0.68 * Math.sin(time * 0.6)
  const glance = rest * (0.5 + 0.5 * Math.sin(scan)) ** 9
  const swell = time * 2.2 + 0.53 * Math.sin(time * 0.84)
  const pitch = paddle * 0.008 * Math.cos(swell)
  const bank = paddle * 0.016 * Math.sin(2.3 * time + swell)
  a.bank += bank; a.pitch += pitch
  a.sink += high * (0.004 * rest * Math.sin(swell) + 0.009 * paddle * Math.sin(swell) - 0.007 * walk * Math.cos(2 * step))
  // Ease the dip over the planted foot. The neck takes 3/4 of its pitch in birdPose.
  const reach = 0.043 * glance - 0.065 * free * walk * Math.cos(2 * step - 0.64)
  const elevation = a.pitch - pitch - 0.75 * a.neck - a.head
  a.neck += reach
  a.head += pitch - 0.75 * reach + air * 0.12 * Math.tanh(2 * elevation)
  a.roll += 0.105 * glance * Math.sin(0.52 * time) - 0.041 * walk * Math.sin(step) - 0.7 * bank - air * 0.13 * Math.tanh(3 * a.bank)

  // Hold a shallow gull-wing bend when gliding. Let the tips trail the wrist on recovery.
  const load = a.flap * a.flap + 3 * a.hand * a.hand, power = load / (0.48 + load)
  a.flap += air * (0.046 - 0.085 * power)
  a.hand -= air * (0.059 * (1 - power) + 0.108 * power * Math.cos(wing - 0.37))
  a.tail += air * 0.06 * power * Math.sin(wing - 0.52)
}
