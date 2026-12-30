// Probe the Chromium we actually ship to the set. A Vulkan ICD alone doesn't
// mean ANGLE chose it, or that it can render and read back a WebGL2 frame.
import { availableParallelism, cpus, homedir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { chromium } from 'playwright'
import { registry } from 'playwright-core/lib/coreBundle'

function manifest() {
  if (process.env.SCENE_KIT_LVP_ICD) return process.env.SCENE_KIT_LVP_ICD
  const local = join(homedir(), '.local/share/scene-kit/mesa/lvp.json')
  if (existsSync(local)) return local
  const dir = '/usr/share/vulkan/icd.d'
  if (existsSync(dir)) {
    const name = readdirSync(dir).find(n => /^lvp_icd.*\.json$/.test(n))
    if (name) return join(dir, name)
  }
}

export function candidates() {
  const choices = { swiftshader: { args: ['--use-gl=angle', '--use-angle=swiftshader'] } }
  const path = manifest()
  if (path) {
    try {
      const lib = JSON.parse(readFileSync(path, 'utf8')).ICD.library_path
      if (typeof lib !== 'string' || !lib) throw Error('Missing driver library')
      const env = { ...process.env, VK_DRIVER_FILES: path, VK_ICD_FILENAMES: path,
        LP_NUM_THREADS: String(Math.min(availableParallelism(), 8)) }
      if (isAbsolute(lib)) env.LD_LIBRARY_PATH = [dirname(lib), env.LD_LIBRARY_PATH].filter(Boolean).join(':')
      choices.mesa = { env, args: ['--use-gl=angle', '--use-angle=vulkan', '--ignore-gpu-blocklist',
        '--enable-unsafe-swiftshader', '--disable-vulkan-surface', '--use-vulkan=native'] }
    } catch (error) { console.warn('Unavailable Mesa ICD:', error.message) }
  }
  return choices
}

export function machine(choices) {
  const path = choices.mesa?.env.VK_DRIVER_FILES
  const lib = path && JSON.parse(readFileSync(path, 'utf8')).ICD.library_path
  const stamp = file => file && [file, statSync(file, { throwIfNoEntry: false })?.mtimeMs]
  return [cpus()[0]?.model, availableParallelism(), stamp(registry.registry.findExecutable('chromium-headless-shell').executablePath()), stamp(path), stamp(lib)]
}

function drawTest() {
  const canvas = document.createElement('canvas')
  canvas.width = 640; canvas.height = 360
  const gl = canvas.getContext('webgl2', { antialias: false })
  const debug = gl?.getExtension('WEBGL_debug_renderer_info')
  if (!debug || !gl.getExtension('EXT_color_buffer_float')) throw Error('WebGL2 float targets unavailable')
  const renderer = gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
  const program = gl.createProgram()
  function shader(type, source) {
    const s = gl.createShader(type)
    gl.shaderSource(s, '#version 300 es\n' + source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(program, s)
  }
  shader(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
  shader(gl.FRAGMENT_SHADER, `precision highp float;
    out vec4 color;
    void main(){
      vec3 p=vec3(gl_FragCoord.xy/640.,0.5);
      for(int i=0;i<24;i++) p=normalize(abs(p.zxy-vec3(0.4,0.6,0.7))+p*0.25);
      color=vec4(0.25,p.x,0.75,1.);
    }`)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const bytes = new Uint8Array(canvas.width * canvas.height * 4)
  const timings = []
  for (let i = 0; i < 6; i++) {
    const t = performance.now()
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    if (gl.getError() || gl.isContextLost() || Math.abs(bytes[0]-64)>1 || Math.abs(bytes.at(-2)-191)>1) throw Error('Failed pixel check')
    if (i) timings.push(performance.now() - t)
  }
  return { renderer, ms: timings.sort((a,b) => a-b)[2] }
}

export function checkDriver(name, renderer) {
  if (!(name === 'mesa' ? /llvmpipe|lavapipe/i : /swiftshader/i).test(renderer)) {
    throw Error('Unexpected renderer ' + renderer)
  }
}

export async function selectCPU(mode, choices) {
  if (mode !== 'auto' && !Object.hasOwn(choices, mode)) throw Error('Choose --cpu auto, swiftshader or mesa (requires a local lavapipe ICD)')
  const results = []
  for (const [name, config] of Object.entries(choices)) {
    if (mode !== 'auto' && mode !== name) continue
    let browser
    try {
      browser = await chromium.launch({ headless: true, ...config })
      const page = await browser.newPage()
      const { renderer, ms } = await page.evaluate(drawTest)
      checkDriver(name, renderer)
      console.log(`CPU probe ${name} ${ms.toFixed(1)} ms`)
      results.push({ name, ms })
    } catch (e) { console.warn(`Skipping ${name}: ${e.message.split('\n')[0]}`) }
    finally { await browser?.close() }
  }
  if (!results.length) throw Error('No requested CPU renderer passed WebGL checks')
  return results.sort((a,b) => a.ms-b.ms)[0].name
}
