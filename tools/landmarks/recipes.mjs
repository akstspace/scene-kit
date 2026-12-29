import { Build } from './build.mjs'
import india from './india.mjs'
import asia from './asia.mjs'
import europe from './europe.mjs'
import world from './world.mjs'
import attractions from './attractions.mjs'
import { peaks } from './peaks.mjs'
import { transport } from './transport.mjs'
import { waters } from './wonders-water.mjs'
import { rocks } from './wonders-rock.mjs'
import views from './views.json' with { type:'json' }

function collection(sites, type) {
  return Object.fromEntries(Object.entries(sites).map(([id,site])=>{
    const category=type==='nature'?'nature':site.at?'airport':'transport'
    return [id,{...site,category,view:views[id],tags:[...new Set([category,...site.tags])]}]
  }))
}
export const destinations = Object.freeze({
  ...collection(peaks,'nature'), ...collection(rocks,'nature'), ...collection(waters,'nature'), ...collection(transport,'transport'),
})
export const recipes = Object.freeze({ ...india, ...asia, ...europe, ...world, ...attractions,
  ...Object.fromEntries(Object.entries(destinations).map(([id,site])=>[id,site.build])) })

export function landmark(id, file) {
  if (!Object.hasOwn(recipes,id)) throw new Error(`Unknown landmark: ${id}`)
  const b = new Build()
  recipes[id](b)
  const solid = b.solid.map(l => l.map(v => Math.round(v * 10) / 10))
  return { ...b.write(file,id), solid }
}
