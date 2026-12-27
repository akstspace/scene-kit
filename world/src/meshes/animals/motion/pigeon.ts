import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  const stride = 2 * Math.PI * a.stride, stroke = 2 * Math.PI * beat
  const air = a.open * a.open * (3 - 2 * a.open), ground = 1 - air
  // The feeding cue can end mid-peck. Follow the smoothed pose through the return.
  const bend = Math.max(0, Math.min(1, (a.neck - 0.51) / 0.84))
  const lean = Math.max(0, Math.min(1, -a.pitch / 0.26))
  const dip = ground * bend * bend * (3 - 2 * bend) * lean * lean * (3 - 2 * lean)
  const walk = (ground - dip) * a.walk, rest = (ground - dip) * (1 - moving)
  // A short thrust just before each footfall, then let the body catch up.
  const step = 2 * stride + 0.57
  const thrust = walk * 0.12 * Math.sin(step) * (1 + 0.5 * Math.cos(step))
  const breath = rest * Math.sin(3.36 * time + 0.42 * Math.sin(0.81 * time))
  const cock = rest * Math.sin(1.72 * time) * (0.5 + 0.5 * Math.cos(2.7 * time + 0.9 * Math.sin(0.7 * time))) ** 5
  // The neck takes 3/4 of its angle in birdPose. Counter it to keep the bill on target.
  const reach = thrust + 0.034 * cock - 0.015 * breath
  a.neck += reach + 0.07 * dip
  a.head -= 0.75 * reach + 0.14 * dip
  a.roll += 0.085 * cock - 0.041 * walk * Math.sin(stride) - 0.18 * air * a.bank
  // Keep the hip within reach of the planted toes on unusually long strides.
  const load = Math.min(1, Math.max(0, (a.step / high - 1.1) / 0.36))
  a.sink += high * (0.003 * breath - 0.135 * thrust + walk * (0.054 * load ** 2 - 0.01 * Math.cos(2 * stride)))
  // Bend at the legs for the last few centimetres; birdPose already lowers the trunk at footfall.
  a.sink += high * dip * (0.115 - 0.025 * a.walk * Math.cos(stride) ** 2)
  a.pitch -= dip * (0.507 + 0.83 * a.pitch)
  // Fold the primaries further back on recovery and open them for the power stroke.
  const recovery = Math.cos(stroke)
  a.hand -= air * 0.05 * recovery * (1 + 0.5 * recovery)
  a.flap += air * 0.04 * Math.sin(stroke)
  a.tail += 0.12 * thrust - air * (0.065 * Math.tanh(3 * a.pitch) + 0.023 * Math.sin(stroke - 0.65))
}
