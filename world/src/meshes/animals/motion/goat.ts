import type { Act } from '../moves'

export default function animate(a: Act, time: number, moving: number, beat: number, high: number, feeding: boolean) {
  const upright = (1 - a.tuck) * (1 - a.sit), walk = a.walk * upright
  const stride = 2 * Math.PI * a.stride
  // The eased neck angle keeps chewing continuous through the end of a bite.
  const browse = Math.min(1, Math.max(0, (a.neck - 0.4) * 1.7))
  const low = browse * browse * (3 - 2 * browse)
  // Absorb the rise of each shoulder at the neck, with the head following slightly later.
  a.neck += walk * 0.032 * Math.sin(2 * stride + 0.38)
  a.head -= walk * 0.017 * Math.sin(2 * stride + 0.16)
  a.roll -= walk * 0.005 * Math.sin(stride)

  // Short bouts of chewing with a quieter pause between them when looking up.
  const bout = (0.5 + 0.5 * Math.sin(1.17 * time + Math.sin(0.67 * time))) ** 3
  const chew = (1 - a.walk) * (low + (1 - low) * bout)
  const jaw = 7.8 * time + 0.6 * Math.sin(1.8 * time)
  const nod = chew * Math.sin(jaw)
  a.head += 0.021 * nod
  a.neck -= 0.009 * nod
  a.roll += 0.027 * chew * Math.cos(jaw)

  // A short, upright brush flicks backwards and springs up again.
  const flick = 1.74 * time + 0.62 * Math.sin(0.88 * time)
  const pulse = (0.5 + 0.5 * Math.cos(flick)) ** 16
  a.tail += 0.1 * upright * pulse * Math.cos(4 * flick) - 0.035 * walk * Math.sin(2 * stride - 0.6)
}
