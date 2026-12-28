import { describe, expect, it, vi } from 'vitest'
import { drawRails } from '../src/minimap'
import type { RailLine } from '../src/world/types'
import type { MetroCar } from '../src/world/rail-network'

const rail = (kind: RailLine['kind'], level: RailLine['level'], points: number[]): RailLine =>
  ({ kind, level, service: false, start: 0, points: new Float32Array(points) })

function context() {
  let dash: number[] = []
  const strokes: { colour: string; dash: number[]; path: number[][] }[] = []
  let path: number[][] = []
  const c = {
    save: vi.fn(), restore: vi.fn(), translate: vi.fn(), rotate: vi.fn(),
    beginPath: vi.fn(() => { path = [] }),
    moveTo: vi.fn((x: number, y: number) => path.push([x,y])),
    lineTo: vi.fn((x: number, y: number) => path.push([x,y])),
    arc: vi.fn(), closePath: vi.fn(), fill: vi.fn(),
    setLineDash: vi.fn((d: number[]) => { dash = [...d] }),
    stroke: vi.fn(() => strokes.push({ colour: c.strokeStyle, dash: [...dash], path: [...path] })),
    strokeStyle: '', fillStyle: '', lineWidth: 0, lineJoin: '', lineCap: '',
  }
  return { c, strokes }
}

describe('rail minimap', () => {
  it('draws underground and elevated metro, railway and each ramp segment at the correct level', () => {
    const { c, strokes } = context()
    const lines = [
      rail('metro','tunnel',[10,-8,20,30,-8,20]),
      rail('metro','bridge',[10,9,30,30,9,30]),
      rail('rail','surface',[10,0,40,30,0,40]),
      rail('metro','ramp',[10,-8,50,20,-8,50,30,0,50]),
    ]
    drawRails(c as unknown as CanvasRenderingContext2D, lines, [], 10, 20, 2)
    const tunnel = strokes.filter(s => s.colour === '#8256af')
    const metro = strokes.filter(s => s.colour === '#762aa1')
    const railway = strokes.find(s => s.colour === '#404b51')!
    expect(tunnel.map(s => s.path)).toEqual([[[0,0],[40,0]], [[0,60],[20,60]]])
    expect(tunnel.every(s => s.dash.join(',') === '9,7')).toBe(true)
    expect(metro.map(s => s.path)).toEqual([[[0,20],[40,20]], [[20,60],[40,60]]])
    expect(metro.every(s => s.dash.length === 0)).toBe(true)
    expect(railway.path).toEqual([[0,40],[40,40]])
  })

  it('marks each station and only the leading carriage at its transformed location', () => {
    const { c } = context()
    const front = { cab:'front', x:18, z:27, y:9, heading:.5 } as MetroCar
    const middle = { ...front, cab:'middle', x:14 } as MetroCar
    drawRails(c as unknown as CanvasRenderingContext2D, [], [front,middle], 10, 20, 2,
      [{x:12,z:23,y:9,heading:0,half:2,name:'Station'}])
    expect(c.arc).toHaveBeenCalledTimes(1)
    expect(c.arc).toHaveBeenCalledWith(4,6,10,0,Math.PI*2)
    expect(c.translate).toHaveBeenCalledTimes(1)
    expect(c.translate).toHaveBeenCalledWith(16,14)
    expect(c.rotate).toHaveBeenCalledWith(.5)
  })
})
