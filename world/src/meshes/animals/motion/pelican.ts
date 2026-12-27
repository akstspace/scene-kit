import type { Act } from '../moves'

/** A heavy swimmer coasts between strokes and occasionally sights down its bill. */
export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  const afloat = (1 - a.open) * (1 - a.tuck) * (1 - a.sit)
  const swell = 1.54 * time + 0.38 * Math.sin(0.57 * time)
  const phase = a.stride * 2 * Math.PI, step = a.walk * Math.sin(phase)
  // Alternate broad strokes with a short glide; each push lifts the breast.
  const effort = moving * moving * (3 - 2 * moving) * (0.66 + 0.34 * Math.sin(0.91 * time))
  const paddle = time * 3.8 + beat * 2 * Math.PI + 0.37 * Math.sin(0.91 * time)
  const push = effort * Math.sin(2 * paddle - 0.6)
  const pitch = afloat * (0.009 * Math.sin(swell) + 0.006 * push)
  // Lean against birdPose's stride yaw to keep the eye over the water track.
  const bank = afloat * (0.007 * Math.sin(swell * 0.74 + 1.1) + 0.012 * effort * Math.sin(paddle) - 0.021 * step)
  a.bank += bank - afloat * 0.05 * step
  a.pitch += pitch
  a.sink += high * afloat * (0.012 * Math.cos(swell) - 0.025 * a.walk * Math.cos(phase) ** 2 - 0.005 * push)

  // Ease out of the glance as the neck bends into a dip or turns to watch.
  const free = afloat / (1 + (2.5 * a.side) ** 4 + (5 * (a.head + 0.8 * a.neck)) ** 4)
  const look = free * (1 - 0.42 * moving) * Math.max(0, Math.sin(0.68 * time + 0.8 * Math.sin(0.31 * time))) ** 4
  const reach = 0.046 * look + 0.012 * free * push
  a.neck += reach
  a.side += 0.04 * afloat * step + 0.095 * look * Math.sin(0.32 * time)
  // Project the rocking into the gaze direction and counter both neck joints (45% and 35%).
  const c = Math.cos(a.side), s = Math.sin(a.side)
  a.head += pitch * c + bank * s - 0.8 * reach + 0.062 * look
  a.roll -= 0.97 * (bank * c - pitch * s)
}
