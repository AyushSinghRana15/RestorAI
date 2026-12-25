import { useRef, useState } from 'react'
import { Hand } from 'lucide-react'

/**
 * The picture area shared by the crack and colour editors: zoom, plus pointer
 * positions translated into image pixels. `brush` is the brush width in image pixels.
 */
export default function Stage({ width, height, brush, onStart, onMove, onEnd, children, label }) {
  const box = useRef(null)
  const drawing = useRef(false)
  const [zoom, setZoom] = useState(1)
  const [cursor, setCursor] = useState(null)
  const [moving, setMoving] = useState(false)   // drag to move around a zoomed photo
  const scroller = useRef(null)
  const grab = useRef(null)

  const locate = (e) => {
    const r = box.current.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * width, y: ((e.clientY - r.top) / r.height) * height, scale: r.width / width }
  }
  const finish = () => { grab.current = null; if (drawing.current) { drawing.current = false; onEnd?.() } }

  return (
    <div className="card overflow-hidden">
      <div ref={scroller} className="max-h-[70vh] overflow-auto bg-mat">
        <div ref={box} aria-label={label} role="img"
          className="relative mx-auto select-none"
          style={{ width: `min(${zoom * 100}%, ${(zoom * 70 * width) / height}vh)`, aspectRatio: `${width}/${height}`, touchAction: 'none', cursor: moving ? 'grab' : brush ? 'none' : 'crosshair' }}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            if (moving) { grab.current = { x: e.clientX, y: e.clientY }; return }
            drawing.current = true
            onStart(locate(e))
          }}
          onPointerMove={(e) => {
            if (moving) {
              if (!grab.current) return
              scroller.current.scrollBy(grab.current.x - e.clientX, grab.current.y - e.clientY)
              grab.current = { x: e.clientX, y: e.clientY }
              return
            }
            const p = locate(e)
            setCursor(p)
            if (drawing.current) onMove?.(p)
          }}
          onPointerUp={finish} onPointerCancel={finish} onPointerLeave={() => setCursor(null)}>
          {children}
          {brush && cursor && !moving && (
            <span className="pointer-events-none absolute rounded-full border-2 border-white shadow-[0_0_0_1px_#000]"
              style={{ width: brush * cursor.scale, height: brush * cursor.scale, left: (cursor.x - brush / 2) * cursor.scale, top: (cursor.y - brush / 2) * cursor.scale }} />
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-line px-3 py-2 text-sm">
        <span className="text-muted">Zoom</span>
        {[1, 2, 4].map((z) => (
          <button key={z} type="button" aria-pressed={zoom === z} onClick={() => { setZoom(z); if (z === 1) setMoving(false) }} className={`btn px-3 py-1 ${zoom === z ? 'btn-on' : ''}`}>{z}x</button>
        ))}
        {zoom > 1 && <button type="button" aria-pressed={moving} onClick={() => { setMoving(!moving); setCursor(null) }} className={`btn px-3 py-1 ${moving ? 'btn-on' : ''}`}><Hand size={15} aria-hidden="true" />Move</button>}
      </div>
    </div>
  )
}
