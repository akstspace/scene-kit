import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  const tau = 2 * Math.PI, air = a.open * a.open * (3 - 2 * a.open), ground = 1 - air
  // Cock one eye towards the ground, holding the bill on target. Follow the actual
  // neck bend through a peck so the tilt eases out even when feeding switches abruptly.
  const still = ground * (1 - a.walk) ** 2 / (1 + (a.neck * 1.9) ** 2)
  const look = still * (0.5 + 0.5 * Math.sin(time * 2.17 + Math.sin(time * 0.67))) ** 5
  const eye = Math.tanh(3 * Math.sin(time * 1.03 + 0.8))
  a.roll -= 0.12 * eye * look
  a.tail += 0.024 * look

  // The head and tail steady the alternating shoulder roll and yaw of the walk.
  const sway = ground * moving * a.walk * Math.sin(tau * a.stride)
  a.roll -= 0.04 * sway
  a.side += 0.036 * sway
  a.wag -= 0.05 * sway

  // The wrist folds on the brisk recovery; the tail follows the shoulder a little
  // late. Estimate effort from the arm and lagging hand so held wings stay quiet.
  const phase = tau * beat, lift = Math.cos(phase)
  const load = a.flap ** 2 + 3.2 * a.hand ** 2, effort = air * load / (0.18 + load)
  a.flap += effort * 0.04 * Math.sin(2 * phase)
  a.hand -= effort * 0.078 * lift * (1 + 0.5 * lift)
  a.tail -= effort * 0.028 * Math.sin(phase - 0.65)
  a.roll -= air * 0.14 * Math.tanh(1.6 * a.bank)
}
