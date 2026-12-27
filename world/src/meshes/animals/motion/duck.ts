import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  // Use the continuous dip/preen angles: the feeding flag flips before the pose recovers.
  const afloat = (1 - a.open) * (1 - a.tuck) * (1 - a.sit) / (1 + (4 * a.pitch) ** 4)
  const coot = high < 0.12, reach = Math.min(1, Math.max(0, (a.neck - 0.55) / 0.45))
  const dip = afloat * reach * reach * (3 - 2 * reach)
  const free = afloat / (1 + (4 * (a.head + 0.75 * a.neck)) ** 4 + a.side ** 4)
  const glide = moving * moving * (3 - 2 * moving)
  const swell = 1.78 * time + 0.54 * Math.sin(0.73 * time)
  const stroke = 5.2 * time + 2 * Math.PI * beat + 0.3 * Math.sin(1.14 * time)
  const paddle = glide * Math.sin(stroke), push = glide * Math.sin(2 * stroke - 0.65)
  // Remove the terrestrial bounce and steady the gaze against birdPose's stride yaw.
  const stride = 2 * Math.PI * a.stride, step = a.walk * Math.sin(stride)
  const bank = afloat * (0.005 * Math.sin(swell) + 0.021 * paddle)
  const pitch = afloat * (0.009 * Math.cos(swell) + 0.006 * push)
  a.bank += bank - afloat * 0.05 * step
  a.sink -= high * afloat * (0.025 * a.walk * Math.cos(stride) ** 2 + 0.009 * Math.sin(swell) + 0.004 * push)
  a.sink += high * dip * (coot ? 0.12 : 0.032)
  a.pitch += pitch - dip * (coot ? 0.134 : 0.11)
  a.side += 0.05 * step * afloat
  // The smaller coot thrusts its head farther forward with each kick.
  const neck = free * ((coot ? 0.08 : 0.023) * push + (1 - glide) * 0.03 * Math.sin(0.77 * time) * Math.sin(2.07 * time))
  // For a sideways glance, bank also raises the bill. Project both rotations
  // into its frame (birdPose gives the short neck 35% and head 45% of side).
  const yaw = 0.8 * a.side, cs = Math.cos(yaw), sn = Math.sin(yaw)
  a.neck += neck
  a.head += pitch * cs + bank * sn - 0.75 * neck * Math.cos(0.45 * a.side)
  a.roll -= 0.86 * (bank * cs - pitch * sn)
  a.wag += afloat * glide * 0.034 * Math.sin(stroke - 0.9)
  a.tail -= afloat * glide * 0.018 * Math.sin(2 * stroke - 1.3)
}
