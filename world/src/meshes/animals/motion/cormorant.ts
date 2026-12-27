import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  const free = (1 - a.open) * (1 - a.tuck) * (1 - a.sit) / (1 + (4 * a.pitch) ** 4)
  const swim = moving * moving * (3 - 2 * moving)
  // Alternate feet at the surface, allowing a glide between bouts of paddling.
  const phase = 5.2 * time + 2 * Math.PI * beat + 0.38 * Math.sin(0.74 * time)
  const paddle = free * swim * (0.72 + 0.28 * Math.sin(1.13 * time))
  const swell = free * Math.sin(1.63 * time + 0.5 * Math.sin(0.91 * time))
  const push = paddle * Math.sin(2 * phase)
  const pitch = 0.006 * swell + 0.008 * push
  // Counter the land gait in birdPose. Lean into its yaw to steady the long neck.
  const stride = 2 * Math.PI * a.stride, step = free * a.walk * Math.sin(stride)
  const bank = 0.018 * paddle * Math.sin(phase) - 0.028 * step
  a.sink += high * (0.028 * free * swim - 0.017 * swell + 0.012 * push - 0.025 * free * a.walk * Math.cos(stride) ** 2)
  a.pitch += pitch
  a.bank += bank - 0.05 * step
  a.wag += 0.045 * paddle * Math.sin(phase - 0.68) - 0.095 * step
  a.tail += 0.025 * free * swim - 1.6 * pitch

  // Fade the forward reach with the actual feeding or watching pose.
  const gaze = 1 / (1 + (3 * (a.head + 0.8 * a.neck)) ** 4 + (2 * a.side) ** 2)
  const scan = free * gaze * (0.5 + 0.5 * Math.sin(time + 0.73 * Math.sin(time * 0.42))) ** 5
  const neck = gaze * (0.062 * swim * free + 0.016 * push) + 0.058 * scan
  // Resolve the rocking into the direction of gaze. Neck and nape take 45% and 35%.
  const c = Math.cos(a.side), s = Math.sin(a.side)
  a.side += 0.04 * step
  a.neck += neck
  a.head += pitch * c + bank * s - 0.8 * neck + 0.034 * scan
  a.roll += pitch * s - bank * c
}
