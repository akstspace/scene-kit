import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  const free = (1 - a.tuck) * (1 - a.sit), phase = beat * 2 * Math.PI
  // Follow the lowering neck through both edges of a feed; the trigger switches before the pose settles.
  const reach = Math.min(1, Math.max(0, (a.neck - 0.49) / 0.54))
  const forage = reach * reach * (3 - 2 * reach)
  const run = moving * moving * (3 - 2 * moving)
  const hop = free * run * (1 - forage), idle = free * (1 - run) * (1 - forage)
  a.hop = beat
  a.push = hop

  // Absorb the landing just after half a turn. The head counters the neck while the brush trails the hop.
  const rise = hop * Math.sin(phase + 0.6)
  a.sink += high * 0.024 * hop * (0.5 - 0.5 * Math.cos(phase - 0.5)) ** 4
  a.pitch -= 0.035 * rise + free * forage * 0.97 * a.pitch
  a.neck += 0.052 * rise
  a.head -= 0.0555 * rise // includes the 10% of trunk pitch that reaches the head
  a.tail += hop * (0.036 + 0.089 * Math.sin(phase - 0.4))

  // A brief listening tilt, a flick and a quieter recoil. Give the snout clearance while nosing the ground.
  const listen = idle * (0.5 + 0.5 * Math.sin(2.9 * time + 0.8 * Math.sin(1.3 * time))) ** 7
  a.roll += 0.064 * listen * Math.sin(4.7 * time)
  a.tail -= listen * (0.064 + 0.041 * Math.sin(14 * time))
  a.neck -= free * forage * (0.131 + 0.009 * Math.sin(18 * time))
}
