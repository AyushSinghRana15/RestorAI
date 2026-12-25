import { useCallback, useEffect, useRef, useState } from 'react'
import { Brush, Download, Eraser, Eye, MousePointerClick, Redo2, RotateCcw, Undo2 } from 'lucide-react'
import Stage from './Stage'
import { Notice, Slider } from '../components/ui'
import { NEUTRAL, meanLightness, paint, render, selectSimilar, stretchMask, toLab } from '../lib/colour'
import { noteExport } from '../services/api'

const PREVIEW = 1100
const SWATCHES = ['#b3262e', '#d9772b', '#e0b83c', '#4f7d3a', '#2f7f86', '#2d5fa8', '#6b4a9c', '#c98a8a', '#8a5a3b', '#d8b793', '#f2ede2', '#2b2b2e']
const START = { layers: [], adjust: NEUTRAL }

export default function ColourStep({ job }) {
  const canvas = useRef(null)
  const source = useRef(null)      // full-size photo
  const lab = useRef(null)         // preview pixels
  const [size, setSize] = useState(null)
  const [error, setError] = useState('')
  const [history, setHistory] = useState({ list: [START], at: 0, key: '', time: 0 })
  const state = history.list[history.at]
  const [activeId, setActiveId] = useState(null)
  const [tool, setTool] = useState('select')
  const [colour, setColour] = useState(SWATCHES[5])
  const [tolerance, setTolerance] = useState(20)
  const [brush, setBrush] = useState(50)
  const [before, setBefore] = useState(false)
  const [exporting, setExporting] = useState(false)
  const stroke = useRef(null)
  const frame = useRef(0)
  const nextId = useRef(1)
  const active = state.layers.find((l) => l.id === activeId)

  useEffect(() => {
    let live = true
    const img = new Image()
    img.onload = () => {
      if (!live) return
      const k = Math.min(1, PREVIEW / Math.max(img.naturalWidth, img.naturalHeight))
      const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k)
      const c = document.createElement('canvas')
      c.width = w; c.height = h
      const ctx = c.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, w, h)
      lab.current = toLab(ctx.getImageData(0, 0, w, h).data)
      source.current = img
      setSize({ w, h })
    }
    img.onerror = () => live && setError('The restored photo could not be loaded. Refresh the page to try again.')
    img.src = job.images.final
    return () => { live = false }
  }, [job.images.final])

  const draw = useCallback((layers, adjust) => {
    if (!size) return
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const ctx = canvas.current?.getContext('2d')
      if (!ctx) return
      const px = ctx.createImageData(size.w, size.h)
      render(lab.current, px.data, layers, adjust)
      ctx.putImageData(px, 0, 0)
    })
  }, [size])

  useEffect(() => { before ? draw([], NEUTRAL) : draw(state.layers, state.adjust) }, [state, before, draw])

  /** Add an undo step. Repeated changes with the same key (dragging a slider) share one step. */
  const commit = (next, key = '') => setHistory((h) => {
    const now = Date.now()
    const merge = key && h.key === key && now - h.time < 900
    const list = [...h.list.slice(0, merge ? h.at : h.at + 1), next].slice(-30)
    return { list, at: list.length - 1, key, time: now }
  })
  const step = (d) => setHistory((h) => ({ ...h, at: Math.min(h.list.length - 1, Math.max(0, h.at + d)), key: '' }))

  useEffect(() => {
    const onKey = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return
      e.preventDefault()
      step(e.shiftKey ? 1 : -1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const newLayer = (mask) => {
    const id = nextId.current++
    return { id, name: `Area ${id}`, colour, strength: 90, lightness: 0, mask, mean: meanLightness(lab.current, mask) }
  }
  const change = (id, patch, key) => commit({ ...state, layers: state.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) }, key && `${key}${id}`)
  const pick = (hex) => { setColour(hex); if (active) change(active.id, { colour: hex }, 'colour') }

  const onStart = (p) => {
    if (!size) return
    if (tool === 'select') {
      const x = Math.min(size.w - 1, Math.max(0, Math.floor(p.x))), y = Math.min(size.h - 1, Math.max(0, Math.floor(p.y)))
      const layer = newLayer(selectSimilar(lab.current, size.w, size.h, x, y, tolerance))
      commit({ ...state, layers: [...state.layers, layer] })
      setActiveId(layer.id)
      return
    }
    if (tool === 'erase' && !active) return
    const layer = active ? { ...active, mask: active.mask.slice() } : newLayer(new Uint8Array(size.w * size.h))
    stroke.current = { layer, last: p, isNew: !active }
    onMove(p)
  }
  const strokeLayers = () => {
    const { layer, isNew } = stroke.current
    return isNew ? [...state.layers, layer] : state.layers.map((l) => (l.id === layer.id ? layer : l))
  }
  const onMove = (p) => {
    const s = stroke.current
    if (!s) return
    paint(s.layer.mask, size.w, size.h, s.last, p, brush, tool === 'erase')
    s.last = p
    draw(strokeLayers(), state.adjust)
  }
  const onEnd = () => {
    const s = stroke.current
    if (!s) return
    s.layer.mean = meanLightness(lab.current, s.layer.mask)
    commit({ ...state, layers: strokeLayers() })
    setActiveId(s.layer.id)
    stroke.current = null
  }

  const download = async (type) => {
    setExporting(true); setError('')
    await new Promise((r) => setTimeout(r, 30))   // let the button show its busy state
    try {
      const img = source.current, W = img.naturalWidth, H = img.naturalHeight, rows = 256
      const c = document.createElement('canvas')
      c.width = W; c.height = H
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const untouched = !state.layers.length && Object.values(state.adjust).every((v) => v === 0)
      for (let y = 0; !untouched && y < H; y += rows) {
        const h = Math.min(rows, H - y)
        const px = ctx.getImageData(0, y, W, h)
        const layers = state.layers.map((l) => ({ ...l, mask: stretchMask(l.mask, size.w, size.h, W, H, y, y + h) }))
        render(toLab(px.data), px.data, layers, state.adjust)
        ctx.putImageData(px, 0, y)
        await new Promise((r) => setTimeout(r))
      }
      const blob = await new Promise((r) => c.toBlob(r, `image/${type}`, 0.95))
      if (!blob) throw new Error('export')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `restored-edited.${type === 'jpeg' ? 'jpg' : 'png'}`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
      noteExport(job.id)
    } catch {
      setError('The photo could not be saved. Your browser may be low on memory; close other tabs and try again.')
    } finally { setExporting(false) }
  }

  if (!size) return error ? <Notice tone="error">{error}</Notice> : <p className="text-muted">Opening the editor…</p>
  const adjust = (key) => (v) => commit({ ...state, adjust: { ...state.adjust, [key]: v } }, key)
  const tools = [['select', 'Select', MousePointerClick], ['brush', 'Brush', Brush], ['erase', 'Erase', Eraser]]
  const hints = {
    select: 'Click part of the photo, such as a shirt, to recolour it.',
    brush: active ? `Painting adds to ${active.name}.` : 'Paint over the photo to recolour it.',
    erase: active ? `Erasing removes colour from ${active.name}.` : 'Choose an area below before erasing.',
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" disabled={history.at === 0} onClick={() => step(-1)}><Undo2 size={16} aria-hidden="true" />Undo</button>
          <button type="button" className="btn" disabled={history.at === history.list.length - 1} onClick={() => step(1)}><Redo2 size={16} aria-hidden="true" />Redo</button>
          <button type="button" className="btn" disabled={state === START} onClick={() => { commit(START); setActiveId(null) }}><RotateCcw size={16} aria-hidden="true" />Reset</button>
          <button type="button" className={`btn ${before ? 'btn-on' : ''}`} aria-pressed={before} onClick={() => setBefore(!before)}><Eye size={16} aria-hidden="true" />{before ? 'Showing before' : 'Show before'}</button>
          <span className="flex-1" />
          <button type="button" className="btn" disabled={exporting} onClick={() => download('jpeg')}>Download JPG</button>
          <button type="button" className="btn btn-primary" disabled={exporting} onClick={() => download('png')}><Download size={16} aria-hidden="true" />{exporting ? 'Saving…' : 'Download PNG'}</button>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <Stage width={size.w} height={size.h} brush={tool === 'select' ? null : brush} onStart={onStart} onMove={onMove} onEnd={onEnd} label="Photo being recoloured">
          <canvas ref={canvas} width={size.w} height={size.h} className="absolute inset-0 h-full w-full" />
        </Stage>
      </div>

      <div className="space-y-4">
        <div className="card space-y-4 p-5">
          <div className="grid grid-cols-3 gap-2">
            {tools.map(([key, label, Icon]) => <button key={key} type="button" aria-pressed={tool === key} onClick={() => setTool(key)} className={`btn flex-col gap-1 rounded-2xl px-2 py-3 ${tool === key ? 'btn-on' : ''}`}><Icon size={18} aria-hidden="true" />{label}</button>)}
          </div>
          <p className="text-sm text-muted">{hints[tool]}</p>
          {tool === 'select' ? <Slider label="How much to select" value={tolerance} onChange={setTolerance} />
            : <Slider label="Brush size" min={4} max={250} value={brush} onChange={setBrush} suffix=" px" />}
          <div>
            <p className="mb-2 text-sm">Colour</p>
            <div className="flex flex-wrap items-center gap-2">
              {SWATCHES.map((hex) => <button key={hex} type="button" aria-label={`Colour ${hex}`} aria-pressed={colour === hex} onClick={() => pick(hex)}
                className={`h-8 w-8 rounded-full border border-black/20 ${colour === hex ? 'ring-2 ring-accent ring-offset-2' : ''}`} style={{ background: hex }} />)}
              <input type="color" aria-label="Custom colour" value={colour} onChange={(e) => pick(e.target.value)} className="h-8 w-12 cursor-pointer rounded border border-line bg-white" />
            </div>
          </div>
        </div>

        {state.layers.length > 0 && (
          <div className="card p-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-extrabold">Recoloured areas</h2>
              {active && <button type="button" className="text-sm text-accent underline" onClick={() => setActiveId(null)}>New area</button>}
            </div>
            <ul className="space-y-1">
              {state.layers.map((l) => (
                <li key={l.id} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${l.id === activeId ? 'bg-accent-soft' : ''}`}>
                  <button type="button" className="flex flex-1 items-center gap-2 text-left text-sm" aria-pressed={l.id === activeId} onClick={() => { setActiveId(l.id); setColour(l.colour) }}>
                    <span className="h-4 w-4 rounded-full border border-black/20" style={{ background: l.colour }} />{l.name}
                  </button>
                  <button type="button" className="px-2 text-sm text-muted hover:text-ink" onClick={() => { commit({ ...state, layers: state.layers.filter((x) => x.id !== l.id) }); if (l.id === activeId) setActiveId(null) }}>Remove</button>
                </li>
              ))}
            </ul>
            {active && (
              <div className="mt-3 space-y-3 border-t border-line pt-3">
                <Slider label="Strength" value={active.strength} onChange={(v) => change(active.id, { strength: v }, 'strength')} suffix="%" />
                <Slider label="Match lightness" value={active.lightness} onChange={(v) => change(active.id, { lightness: v }, 'lightness')} suffix="%" />
              </div>
            )}
          </div>
        )}

        <div className="card space-y-3 p-5">
          <h2 className="font-extrabold">Whole photo</h2>
          {[['brightness', 'Brightness'], ['contrast', 'Contrast'], ['warmth', 'Warmth'], ['saturation', 'Saturation']].map(([key, label]) =>
            <Slider key={key} label={label} min={-100} value={state.adjust[key]} onChange={adjust(key)} />)}
        </div>
      </div>
    </div>
  )
}
