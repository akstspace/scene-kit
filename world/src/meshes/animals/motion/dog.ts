import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  // Use the smoothed gait and distance travelled. The flap clock is stationary for dogs.
  const phase = a.stride * Math.PI * 2
  const up = (1 - a.tuck) * (1 - a.sit), gait = up * a.walk
  const idle = (1 - a.walk) * (1 - a.tuck)
  const alert = 0.5 + 0.5 * Math.sin(0.94 * time + 0.57 * Math.sin(0.61 * time))
  const listen = idle * alert ** 7, scent = idle * (1 - alert) ** 10
  // Leave the gaze alone when the neck is already reaching for a target.
  const free = Math.max(0, 1 - 6 * (a.neck ** 2 + a.head ** 2) - 2 * a.side ** 2) ** 2
  const settle = gait * (0.034 + 0.028 * Math.sin(2 * phase))
  a.neck += free * (settle + 0.038 * scent - 0.025 * listen)
  a.head += free * (gait * (0.008 + 0.014 * Math.sin(2 * phase + 0.6)) - settle
    + scent * (0.019 + 0.012 * Math.sin(24 * time)))
  a.roll += 0.081 * listen * Math.max(0, 1 - a.neck ** 2) ** 2 * Math.sin(0.43 * time + 0.7)
  // A brief quicker wag overlays the slow sweep already supplied by Fauna.
  a.wag += 0.095 * listen * Math.sin(10.7 * time + 0.63 * Math.sin(1.87 * time))
    + 0.046 * gait * Math.sin(phase - 0.78)
  a.tail += 0.028 * gait * Math.sin(2 * phase - 0.71) - 0.043 * up * listen
}
