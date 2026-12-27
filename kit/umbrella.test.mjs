import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { check } from './check.mjs'
import { Set as Stage } from './director.mjs'

test('umbrella defaults off and a shot can override the film in either direction', async t => {
  const calls = []
  t.after(() => { delete globalThis.gt })
  globalThis.gt = { umbrella: enabled => calls.push(enabled) }
  for (const [film,shot] of [[{},{}], [{umbrella:true},{umbrella:false}], [{umbrella:false},{umbrella:true}], [{umbrella:true},{}]]) {
    const mock = { film, shot, ready() {}, registerBodies() {} }
    await Stage.prototype.finishSetup.call(mock)
  }
  assert.deepEqual(calls, [true, true])
})

test('check validates film and shot umbrella flags without starting the stage', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'umbrella-'))
  t.after(() => rmSync(dir, {recursive:true,force:true}))
  const file = join(dir,'film.mjs')
  writeFileSync(file, `export default {studio:true,umbrella:'yes',shots:[{id:'one',min:1,umbrella:{},frame(S){S.shoot({d:-2,y:1.55},{d:2,y:1},65)}}]}`)
  const { errors } = await check(file)
  assert.equal(errors.filter(e => e.includes('umbrella must be')).length, 2)
})
