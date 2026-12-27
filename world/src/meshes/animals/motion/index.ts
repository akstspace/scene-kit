import type { AnimalId } from '../../animals'
import type { Act } from '../moves'
import cat from './cat'
import dog from './dog'
import cow from './cow'
import goat from './goat'
import squirrel from './squirrel'
import heron from './heron'
import chicken from './chicken'
import pigeon from './pigeon'
import crow from './crow'
import sparrow from './sparrow'
import parakeet from './parakeet'
import gull from './gull'
import duck from './duck'
import cormorant from './cormorant'
import swan from './swan'
import pelican from './pelican'

type Motion = (act: Act, seconds: number, moving: number, beat: number, height: number, feeding: boolean) => void
export const motion: Record<AnimalId, Motion> = {
  cat, dog, cow, goat, squirrel, heron, chicken, pigeon, crow, sparrow, parakeet, gull, duck, cormorant, swan, pelican,
}
