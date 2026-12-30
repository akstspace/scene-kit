import { randomUUID } from 'node:crypto'

// One bounded upload slot per worker. Browser fetch resolves only once Node
// owns the pixels. The generator waits for encoder backpressure before take().
export class CompositeRequired extends Error {}

export function pixelPipe(stage, width, height) {
  const path = '/pixels-' + randomUUID(), length = width * height * 3
  let wanted = -1, pixels
  stage.frames.set(path, async (req, res) => {
    if (req.method !== 'POST' || req.headers.origin !== stage.url ||
        req.headers['x-frame'] !== String(wanted) || wanted < 0 ||
        Number(req.headers['content-length']) !== length) {
      res.writeHead(400)
      return res.end()
    }
    wanted = -1
    const chunks = []
    for await (const part of req) chunks.push(part)
    pixels = Buffer.concat(chunks)
    res.writeHead(204)
    res.end()
  })
  return {
    close: () => stage.frames.delete(path),
    async frame(page, i) {
      wanted = i
      pixels = undefined
      const sent = await page.evaluate(async ([n, path, w, h]) => {
        take(n)
        const gl = gt.renderer.getContext(), canvas = gl.canvas
        const { layer, sub } = window.S
        // A title or custom overlay can be added even on the last tick.
        // Reopen the shot for composited capture if its contract changes.
        if (layer.childNodes.length !== 1 || layer.firstChild !== sub ||
            getComputedStyle(sub).opacity !== '0' || layer.style.cssText ||
            Array.from(document.body.childNodes).some(node => node !== layer && node !== canvas &&
              !['hud', 'panel', 'veil'].includes(node.id) && node.nodeName !== 'SCRIPT' &&
              !(node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) && node.nodeType !== Node.COMMENT_NODE)) return false
        const style = getComputedStyle(canvas)
        const rect = canvas.getBoundingClientRect()
        if (rect.x || rect.y || rect.width !== w || rect.height !== h ||
            getComputedStyle(layer).backgroundColor !== 'rgba(0, 0, 0, 0)' ||
            getComputedStyle(layer).backgroundImage !== 'none' ||
            ['::after', '::before'].some(p => getComputedStyle(layer,p).content !== 'none')) return false
        if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h ||
            gl.getParameter(gl.FRAMEBUFFER_BINDING) !== null || style.filter !== 'none' ||
            style.opacity !== '1' || style.transform !== 'none') return false
        const { rgba, rgb } = window.scenePixels ??= {
          rgba: new Uint8Array(w*h*4), rgb: new Uint8Array(w*h*3)
        }
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
        if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('WebGL readback failed')
        let k = 0
        for (let y = h - 1; y >= 0; y--) {
          for (let j = y*w*4, end = j+w*4; j < end; j += 4) {
            rgb[k++] = rgba[j]; rgb[k++] = rgba[j+1]; rgb[k++] = rgba[j+2]
          }
        }
        const response = await fetch(path, { method: 'POST', headers: { 'x-frame': String(n) }, body: new Blob([rgb]) })
        if (!response.ok) throw Error('Frame transfer failed: ' + response.status)
        return true
      }, [i, path, width, height])
      if (!sent) throw new CompositeRequired()
      if (pixels?.length !== length) throw Error('Incomplete frame')
      return pixels
    }
  }
}

export async function screenshot(page) {
  const cdp = await page.context().newCDPSession(page)
  return async () => Buffer.from((await cdp.send('Page.captureScreenshot', {
    format: 'png', optimizeForSpeed: true
  })).data, 'base64')
}
