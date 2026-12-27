// Bind-space coat gradients and secondary movement share one species ID.
import * as dog from './dog.mjs'
import * as husky from './dog-husky.mjs'
import * as pug from './dog-pug.mjs'
import * as fox from './fox.mjs'
import * as wolf from './wolf.mjs'
import * as cow from './cow.mjs'
import * as spotted from './cow-spotted.mjs'
import * as bull from './bull.mjs'
import * as horse from './horse.mjs'
import * as white from './horse-white.mjs'
import * as donkey from './donkey.mjs'
import * as alpaca from './alpaca.mjs'
import * as llama from './llama.mjs'
import * as sheep from './sheep.mjs'
import * as pig from './pig.mjs'
import * as zebra from './zebra.mjs'
import * as deer from './deer.mjs'
import * as stag from './stag.mjs'

export const breeds = Object.freeze({ dog, 'dog-husky':husky, 'dog-pug':pug, fox, wolf, cow, 'cow-spotted':spotted,
  bull, horse, 'horse-white':white, donkey, alpaca, llama, sheep, pig, zebra, deer, stag })

export function secondary(id) {
  const pose = { pitch:0, yaw:0, roll:0, tail:0, lift:0 }
  return (time, walk, phase, fast=0) => {
    pose.pitch = pose.yaw = pose.roll = pose.tail = pose.lift = 0
    breeds[id].motion(pose,time,walk,phase,fast)
    return pose
  }
}

// The mixer skips writes on constant tracks. Restore the unmodified keys
// before every update so a tilt cannot accumulate across ticks or clips.
export function accents(T, scene, id, seed=0) {
  const sample = secondary(id), turn = new T.Quaternion(), angles = new T.Euler()
  const joint = name => {
    const node = scene.getObjectByName(name)
    if (!node) return
    const bind = node.getWorldQuaternion(new T.Quaternion()), inverse = bind.clone().invert()
    const original = node.quaternion.clone()
    return {
      clear() { node.quaternion.copy(original) },
      apply(pitch,yaw,roll) {
        original.copy(node.quaternion)
        turn.setFromEuler(angles.set(pitch,yaw,roll,'YXZ')).premultiply(inverse).multiply(bind)
        node.quaternion.multiply(turn).normalize()
      }
    }
  }
  const head = joint('Head'), tail = joint('Tail1')
  const cycle = gait => gait.action.time * (2*Math.PI / gait.clip.duration)
  let time = 0, applied = false
  return {
    clear() {
      if (applied) { head?.clear(); tail?.clear(); applied = false }
    },
    apply(gaits, dt, filmTime) {
      time = filmTime ?? time + dt
      const [,walk,run] = gaits, moving = walk.weight + run.weight
      // Sample both clocks during a crossfade. Switching clocks at 50%
      // causes a one-frame head jerk when the strides have different phases.
      const fast = moving > 0 ? run.weight / moving : 0
      const d = sample(time + seed*6.37,moving,cycle(walk),fast)
      let { pitch, yaw, roll, lift, tail:swish } = d
      if (fast > 0) {
        sample(time + seed*6.37,moving,cycle(run),fast)
        pitch += (d.pitch-pitch)*fast; yaw += (d.yaw-yaw)*fast; roll += (d.roll-roll)*fast
        lift += (d.lift-lift)*fast; swish += (d.tail-swish)*fast
      }
      head?.apply(pitch,yaw,roll); tail?.apply(lift,swish,0); applied = true
    }
  }
}
