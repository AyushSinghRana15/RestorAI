import { useEffect, useId, useRef, useState } from 'react'

/* Chart colours come from a palette checked for colour-blind safety. */
export const COLOURS = { blue: '#257de0', orange: '#f47230', critical: '#dc3c3d' }
const GRID = '#f1e8dc', AXIS = '#d3c3b0', INK = '#75645c'
const PAD = { top: 12, right: 12, bottom: 24, left: 44 }

function useWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)))
    watch.observe(ref.current)
    return () => watch.disconnect()
  }, [])
  return [ref, width]
}

function niceMax(value, whole) {
  if (!(value > 0)) return whole ? 4 : 1
  const power = 10 ** Math.floor(Math.log10(value))
  const top = [1, 2, 4, 5, 10].map((m) => m * power).find((m) => m >= value)
  return whole ? Math.max(4, top) : top
}

/**
 * Time chart. kind "line" draws one line per series; "column" stacks the series.
 * series: [{ key, label, colour }], points: [{ ts, [key]: number | null }]
 */
export function TimeChart({ title, points, series, kind = 'line', format = (v) => v, whole, max, hours, span = 0 }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const titleId = useId()
  const height = 200, inner = { w: Math.max(0, width - PAD.left - PAD.right), h: height - PAD.top - PAD.bottom }
  const values = points.flatMap((p) => (kind === 'column' ? [series.reduce((s, k) => s + (p[k.key] || 0), 0)] : series.map((k) => p[k.key] ?? 0)))
  const top = max || niceMax(Math.max(0, ...values), whole)
  const start = points[0]?.ts ?? 0, end = (points.at(-1)?.ts ?? 1) + span
  const x = (ts) => PAD.left + ((ts - start) / Math.max(1, end - start)) * inner.w
  const y = (v) => PAD.top + inner.h * (1 - Math.min(v, top) / top)
  const mid = (p) => x(p.ts + span / 2)
  const time = (ts) => new Date(ts * 1000).toLocaleString([], hours > 24 ? { month: 'short', day: 'numeric', hour: 'numeric' } : { hour: 'numeric', minute: '2-digit' })
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * top)
  const xTicks = width > 0 ? [0, 0.5, 1].map((t) => start + t * (end - start)) : []
  const point = hover != null ? points[hover] : null
  const bar = Math.min(24, Math.max(2, (inner.w / Math.max(1, points.length)) - 2))

  const move = (e) => {
    const px = e.clientX - ref.current.getBoundingClientRect().left
    let best = 0
    points.forEach((p, i) => { if (Math.abs(mid(p) - px) < Math.abs(mid(points[best]) - px)) best = i })
    setHover(best)
  }
  const key = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!d) return
    e.preventDefault()
    setHover((h) => Math.min(points.length - 1, Math.max(0, (h ?? points.length) + d)))
  }
  const paths = (k) => {
    let d = '', open = false
    points.forEach((p) => {
      if (p[k] == null) { open = false; return }
      d += `${open ? 'L' : 'M'}${mid(p).toFixed(1)} ${y(p[k]).toFixed(1)}`
      open = true
    })
    return d
  }
  const lonely = (k) => points.filter((p, i) => p[k] != null && points[i - 1]?.[k] == null && points[i + 1]?.[k] == null)

  return (
    <section className="card p-5" aria-labelledby={titleId}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 id={titleId} className="font-extrabold">{title}</h3>
        {series.length > 1 && <ul className="flex gap-4 text-xs text-muted">{series.map((s) => <li key={s.key} className="flex items-center gap-1.5"><span className={kind === 'line' ? 'h-0.5 w-4' : 'h-2.5 w-2.5 rounded-sm'} style={{ background: s.colour }} />{s.label}</li>)}</ul>}
      </div>
      <div ref={ref} className="relative" style={{ height }}>
        {points.length === 0 ? <p className="pt-16 text-center text-sm text-muted">Nothing recorded yet</p> : width > 0 && (
          <svg width={width} height={height} role="img" aria-label={`${title}. Use the left and right arrow keys to read values.`} tabIndex={0}
            onPointerMove={move} onPointerLeave={() => setHover(null)} onKeyDown={key} onBlur={() => setHover(null)}>
            {ticks.filter((t) => !whole || Number.isInteger(t)).map((t) => (
              <g key={t}><line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} />
                <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={INK} style={{ fontVariantNumeric: 'tabular-nums' }}>{format(t)}</text></g>
            ))}
            {xTicks.map((t, i) => <text key={i} x={x(t)} y={height - 6} textAnchor={['start', 'middle', 'end'][i]} fontSize="11" fill={INK}>{time(t)}</text>)}
            {point && kind === 'line' && <line x1={mid(point)} x2={mid(point)} y1={PAD.top} y2={PAD.top + inner.h} stroke={AXIS} />}
            {kind === 'line' ? series.map((s) => (
              <g key={s.key}>
                <path d={paths(s.key)} fill="none" stroke={s.colour} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                {lonely(s.key).map((p) => <circle key={p.ts} cx={mid(p)} cy={y(p[s.key])} r="4" fill={s.colour} stroke="#fff" strokeWidth="2" />)}
                {point && point[s.key] != null && <circle cx={mid(point)} cy={y(point[s.key])} r="4" fill={s.colour} stroke="#fff" strokeWidth="2" />}
              </g>
            )) : points.map((p, i) => {
              let base = 0
              const last = series.filter((s) => p[s.key]).at(-1)
              return <g key={p.ts} opacity={hover != null && hover !== i ? 0.55 : 1}>{series.map((s) => {
                const v = p[s.key] || 0
                if (!v) return null
                const y1 = y(base) - (base ? 2 : 0), y0 = Math.min(y(base + v), y1 - 1), left = mid(p) - bar / 2
                base += v
                const r = s === last ? Math.min(4, bar / 2, y1 - y0) : 0
                return <path key={s.key} fill={s.colour} d={`M${left} ${y1}V${y0 + r}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}V${y1}Z`} />
              })}</g>
            })}
          </svg>
        )}
        {point && (
          <div role="status" className="pointer-events-none absolute top-0 z-10 min-w-32 rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-md"
            style={mid(point) > width / 2 ? { right: width - mid(point) + 10 } : { left: mid(point) + 10 }}>
            <p className="mb-1 text-muted">{time(point.ts)}</p>
            {series.map((s) => <p key={s.key} className="flex items-center gap-2"><span className="h-0.5 w-3" style={{ background: s.colour }} /><b className="font-semibold">{point[s.key] == null ? 'No data' : format(point[s.key])}</b><span className="text-muted">{s.label}</span></p>)}
          </div>
        )}
      </div>
      {points.length > 0 && (
        <details className="mt-2 text-xs"><summary className="cursor-pointer text-muted">Show as table</summary>
          <div className="mt-2 max-h-48 overflow-auto"><table className="w-full text-left tabular-nums"><thead><tr><th className="py-1 pr-3 font-medium">Time</th>{series.map((s) => <th key={s.key} className="py-1 pr-3 font-medium">{s.label}</th>)}</tr></thead>
            <tbody>{points.map((p) => <tr key={p.ts} className="border-t border-line"><td className="py-1 pr-3">{time(p.ts)}</td>{series.map((s) => <td key={s.key} className="py-1 pr-3">{p[s.key] == null ? '–' : format(p[s.key])}</td>)}</tr>)}</tbody></table></div>
        </details>
      )}
    </section>
  )
}

export function BarRow({ value, max }) {
  return <div className="h-3 w-full min-w-24">{value > 0 && <div className="h-full rounded-r" style={{ width: `${Math.max(1, (value / max) * 100)}%`, background: COLOURS.blue }} />}</div>
}
