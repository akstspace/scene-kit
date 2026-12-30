import { createHash } from 'node:crypto'
import { closeSync, copyFileSync, openSync, readSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parse } from 'acorn'
import { HERE, KIT, MATERIALS, MODELS, STAGE, THREE } from './stage.mjs'

export const digest = data => createHash('sha256').update(data).digest('hex')
const encode = value => JSON.stringify(value, (_, v) => typeof v === 'function' ? v.toString() : v)

// Keep closures and shared setup in every key. Only split an unambiguous
// literal array. Generated shot lists invalidate together on a source edit.
export function splitSource(source, shots) {
  const fallback = { shared: source, parts: [] }
  let program
  try { program = parse(source, { ecmaVersion: 'latest', sourceType: 'module' }) }
  catch { return fallback }
  const film = program.body.find(n => n.type === 'ExportDefaultDeclaration')?.declaration
  const named = (obj, key) => obj?.type === 'ObjectExpression' &&
    obj.properties.find(p => !p.computed && (p.key?.name ?? p.key?.value) === key)?.value
  const list = named(film, 'shots')
  if (list?.type !== 'ArrayExpression' || list.elements.length !== shots.length ||
      list.elements.some((s,i) => named(s,'id')?.value !== shots[i].id)) return fallback
  return {
    shared: source.slice(0, list.start) + '[]' + source.slice(list.end),
    parts: list.elements.map(s => source.slice(s.start, s.end))
  }
}

// The library has thousands of small files. Hash their contents with a
// single scratch buffer, also bounding memory for long recordings.
const scratch = Buffer.allocUnsafe(512 * 1024)
function fileHash(file) {
  const hash = createHash('sha256'), fd = openSync(file, 'r')
  try {
    for (let n; (n = readSync(fd, scratch)); ) hash.update(scratch.subarray(0,n))
    return hash.digest('hex')
  } finally { closeSync(fd) }
}

function tree(root, skip = []) {
  const result = []
  function visit(dir) {
    for (const item of readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name))) {
      const path = join(dir, item.name)
      if (skip.includes(path) || item.name === '.git') continue
      if (item.isSymbolicLink()) throw Error('Incremental rendering requires self-contained inputs without symlinks: ' + path)
      if (item.isDirectory()) visit(path)
      else if (item.isFile()) result.push([path, fileHash(path)])
    }
  }
  visit(root)
  return digest(encode(result))
}

export function shotKeys(file, film, options) {
  const { shots, ...sharedFilm } = film
  const { shared, parts } = splitSource(readFileSync(file, 'utf8'), shots)
  const home = dirname(file)
  const sources = tree(home, [file, join(home, 'out')])
  const resources = []
  for (const dir of [HERE, STAGE, MODELS, MATERIALS, join(KIT,'tools/landmarks'), THREE, join(KIT,'node_modules/@dimforge/rapier3d-compat')]) {
    resources.push(tree(dir))
  }
  const base = digest(encode([file, shared, sharedFilm, sources, resources, options]))
  return new Map(shots.map((s,i) => {
    const { cues, ...shot } = s
    const timing = cues?.map(({ samples, ...c }) => c)
    return [s, digest(encode([base, parts[i], shot, timing]))]
  }))
}

export function atomicFile(file, contents) {
  const tmp = file + '.' + process.pid
  writeFileSync(tmp, contents)
  renameSync(tmp, file)
}

// Cache video only. The sound mix is rebuilt in timeline order, including
// records that only exist after simulation in the browser.
export function shotCache(dir) {
  mkdirSync(dir, { recursive: true })
  return {
    store(key, file, { impacts, actions, conditions, vehicles }) {
      const meta = JSON.stringify({ impacts, actions, conditions, vehicles })
      const video = join(dir, key + '.mp4'), tmp = video + '.' + process.pid
      copyFileSync(file, tmp)
      const hash = digest(key + meta + fileHash(tmp))
      renameSync(tmp, video)
      atomicFile(join(dir, key + '.json'), JSON.stringify({ hash, meta }))
    },
    restore(key, file, shot) {
      try {
        const { hash, meta } = JSON.parse(readFileSync(join(dir, key + '.json'), 'utf8'))
        copyFileSync(join(dir, key + '.mp4'), file)
        if (hash !== digest(key + meta + fileHash(file))) return false
        const { impacts, actions, conditions, vehicles } = JSON.parse(meta)
        Object.assign(shot, { impacts, actions, conditions, vehicles })
        return true
      } catch { return false }
    }
  }
}
