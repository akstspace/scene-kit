import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { shotCache, splitSource } from './shot-cache.mjs'
import { Set as Director } from './director.mjs'
import { pixelPipe } from './capture.mjs'
import { serve } from './stage.mjs'

test('literal shot edits stay local, shared closures and generated lists invalidate together', () => {
  const shots = [{ id:'a' }, { id:'b' }]
  const source = "const x = 1; export default {shots:[{id:'a',frame(){return [x,']']}},{id:'b',min:2}]}"
  const split = s => splitSource(s, shots)
  const a = split(source), b = split(source.replace('min:2','min:3'))
  assert.equal(a.shared, b.shared)
  assert.equal(a.parts[0], b.parts[0])
  assert.notEqual(a.parts[1], b.parts[1])
  assert.notEqual(a.shared, split(source.replace('x = 1','x = 2')).shared)
  for (const dynamic of ['export default {shots:make()}', 'export default {shots:[...clips]}']) {
    assert.equal(split(dynamic).shared, dynamic)
  }
})

test('cache restores audio events and rejects damaged files and metadata', t => {
  const dir = mkdtempSync(join(tmpdir(), 'scene-cache-'))
  t.after(() => rmSync(dir, { recursive:true, force:true }))
  const cache = shotCache(dir), file = join(dir,'source'), dest = join(dir,'copy')
  const events = { impacts:[{ at:0.1 }], actions:[{ gain:1 }], conditions:[{ rain:0.2 }], vehicles:{ tracks:[] } }
  writeFileSync(file,'frames')
  cache.store('first', file, events)
  const shot = {}
  assert.equal(cache.restore('first',dest,shot), true)
  assert.equal(readFileSync(dest,'utf8'),'frames')
  assert.deepEqual(shot,events)
  assert.equal(cache.restore('second',dest,{}), false)
  writeFileSync(join(dir,'first.mp4'),'truncated')
  assert.equal(cache.restore('first',dest,{}), false)
  cache.store('first', file, events)
  writeFileSync(join(dir,'first.json'),'{}')
  assert.equal(cache.restore('first',dest,{}), false)
})

test('a view reuses its silhouette until the angle or geometry changes', () => {
  const director = Object.assign(Object.create(Director.prototype), {
    library:new Map(), o:{h:0}, shoot(eye) { this.eye=eye }
  })
  let reads = 0
  const p = { count:1, version:0, getX(){reads++; return 1}, getY:()=>1, getZ:()=>1 }
  const target = { size:[1,1,1], x:0,y:0,z:0,turn:0,
    vistaGeometry:{center:{x:0,y:0,z:0},positions:[p]} }
  director.vista(target)
  const eye = director.eye
  director.vista(target)
  assert.deepEqual(director.eye, eye)
  assert.equal(reads, 1)
  director.vista(target,20)
  p.version++
  director.vista(target,20)
  assert.equal(reads, 3)
})

test('RGB upload rejects the wrong origin, index, size and repeated deliveries', async t => {
  const stage = await serve()
  t.after(() => stage.close())
  const pipe = pixelPipe(stage, 1, 1)
  const page = { async evaluate(_, [i,path]) {
    const send = (origin, frame, body) => fetch(stage.url+path, {
      method:'POST', headers:{origin,'x-frame':String(frame)}, body
    }).then(r=>r.status)
    assert.equal(await send('null',i,'abc'),400)
    assert.equal(await send(stage.url,i+1,'abc'),400)
    assert.equal(await send(stage.url,i,'ab'),400)
    assert.equal(await send(stage.url,i,'abc'),204)
    assert.equal(await send(stage.url,i,'abc'),400)
    return true
  } }
  assert.deepEqual(await pipe.frame(page, 0), Buffer.from('abc'))
  pipe.close()
  assert.equal(stage.frames.size,0)
})

test('silent Vulkan fallback cannot pass the Mesa probe', async () => {
  const { checkDriver } = await import('./cpu.mjs')
  checkDriver('mesa', 'ANGLE (Mesa, llvmpipe)')
  checkDriver('swiftshader', 'ANGLE (SwiftShader Device)')
  assert.throws(() => checkDriver('mesa', 'ANGLE (SwiftShader Device)'))
  assert.throws(() => checkDriver('swiftshader', 'ANGLE (Discrete GPU)'))
})
