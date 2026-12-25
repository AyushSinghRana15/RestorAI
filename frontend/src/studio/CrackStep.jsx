import { useEffect, useRef, useState } from 'react'
import { Brush, Eraser, ScanSearch, Undo2 } from 'lucide-react'
import Stage from './Stage'
import { Notice, Slider } from '../components/ui'
import { detectCracks, errorText, saveMask } from '../services/api'

const RED = [225, 29, 72]

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image'))
    img.src = src
  })
}

export default function CrackStep({ job, onJob, onNext }) {
  const canvas = useRef(null)
  const last = useRef(null)
  const undoStack = useRef([])
  const [undoCount, setUndoCount] = useState(0)
  const [tool, setTool] = useState('add')
  const [size, setSize] = useState(Math.max(6, Math.round(Math.max(job.width, job.height) / 90)))
  const [sensitivity, setSensitivity] = useState(40)
  const [show, setShow] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    let live = true
    loadImage(job.images.mask).then((img) => {
      if (!live) return
      const ctx = canvas.current.getContext('2d', { willReadFrequently: true })
      ctx.globalCompositeOperation = 'source-over'
      ctx.drawImage(img, 0, 0)
      const px = ctx.getImageData(0, 0, job.width, job.height)
      for (let i = 0; i < px.data.length; i += 4) {
        const on = px.data[i] > 127
        px.data[i] = RED[0]; px.data[i + 1] = RED[1]; px.data[i + 2] = RED[2]; px.data[i + 3] = on ? 255 : 0
      }
      ctx.putImageData(px, 0, 0)
      undoStack.current = []; setUndoCount(0); setTouched(false)
    }).catch(() => live && setError('The crack marks could not be loaded. Refresh the page to try again.'))
    return () => { live = false }
  }, [job.images.mask, job.width, job.height])

  const stroke = (p) => {
    const ctx = canvas.current.getContext('2d')
    ctx.globalCompositeOperation = tool === 'add' ? 'source-over' : 'destination-out'
    ctx.strokeStyle = `rgb(${RED})`
    ctx.lineWidth = size; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath()
    const from = last.current || p
    ctx.moveTo(from.x, from.y); ctx.lineTo(p.x + 0.01, p.y)
    ctx.stroke()
    last.current = p
  }
  const remember = () => {
    const ctx = canvas.current.getContext('2d')
    undoStack.current = [...undoStack.current.slice(-7), ctx.getImageData(0, 0, job.width, job.height)]
    setUndoCount(undoStack.current.length)
    setTouched(true)
  }
  const undo = () => {
    const px = undoStack.current.pop()
    if (px) canvas.current.getContext('2d').putImageData(px, 0, 0)
    setUndoCount(undoStack.current.length)
  }
  const clear = () => { remember(); canvas.current.getContext('2d').clearRect(0, 0, job.width, job.height) }

  const run = async (work) => {
    setBusy(true); setError('')
    try { await work() } catch (err) { setError(errorText(err)) } finally { setBusy(false) }
  }
  const redetect = () => {
    if (touched && !window.confirm('Finding cracks again replaces the marks you painted. Continue?')) return
    run(async () => onJob(await detectCracks(job.id, sensitivity)))
  }
  const next = () => run(async () => {
    if (touched) {
      const out = document.createElement('canvas')
      out.width = job.width; out.height = job.height
      const ctx = out.getContext('2d')
      const px = canvas.current.getContext('2d').getImageData(0, 0, job.width, job.height)
      for (let i = 0; i < px.data.length; i += 4) {
        const v = px.data[i + 3] > 127 ? 255 : 0
        px.data[i] = px.data[i + 1] = px.data[i + 2] = v; px.data[i + 3] = 255
      }
      ctx.putImageData(px, 0, 0)
      const blob = await new Promise((r) => out.toBlob(r, 'image/png'))
      onJob(await saveMask(job.id, blob))
    }
    onNext()
  })

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <Stage width={job.width} height={job.height} brush={size} label="Your photo with cracks marked in red"
        onStart={(p) => { remember(); last.current = null; stroke(p) }} onMove={stroke} onEnd={() => { last.current = null }}>
        <img src={job.images.original} alt="" className="absolute inset-0 h-full w-full" draggable="false" />
        <canvas ref={canvas} width={job.width} height={job.height} className="absolute inset-0 h-full w-full"
          style={{ opacity: show ? 0.6 : 0 }} />
      </Stage>

      <div className="space-y-4">
        <div className="card space-y-4 p-5">
          <div>
            <h2 className="text-lg font-extrabold">Check the cracks</h2>
            <p className="mt-1 text-sm text-muted">Red areas will be repaired. Paint over any crack that was missed, and erase red from badges, writing or anything else that is not damage. No cracks at all? Choose Clear all.</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={tool === 'add'} className={`btn ${tool === 'add' ? 'btn-on' : ''}`} onClick={() => setTool('add')}><Brush size={16} aria-hidden="true" />Paint</button>
            <button type="button" aria-pressed={tool === 'erase'} className={`btn ${tool === 'erase' ? 'btn-on' : ''}`} onClick={() => setTool('erase')}><Eraser size={16} aria-hidden="true" />Erase</button>
          </div>
          <Slider label="Brush size" min={2} max={Math.round(Math.max(job.width, job.height) / 10)} value={size} onChange={setSize} suffix=" px" />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn" disabled={!undoCount} onClick={undo}><Undo2 size={16} aria-hidden="true" />Undo</button>
            <button type="button" className="btn" onClick={clear}>Clear all</button>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show marks</label>
        </div>
        <div className="card space-y-3 p-5">
          <Slider label="Crack sensitivity" value={sensitivity} onChange={setSensitivity} />
          <button type="button" className="btn w-full" disabled={busy} onClick={redetect}><ScanSearch size={16} aria-hidden="true" />Find cracks again</button>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={next}>{busy ? 'Working…' : 'Continue'}</button>
      </div>
    </div>
  )
}
