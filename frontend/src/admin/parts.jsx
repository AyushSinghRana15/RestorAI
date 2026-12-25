export const STAGE_NAMES = { detect: 'Find cracks', repair: 'Repair cracks', colour: 'Restore colour', faces: 'Sharpen faces', upscale: 'Enlarge' }

export const ms = (v) => (v == null ? '–' : v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)} s` : `${Math.round(v)} ms`)
export const seconds = (v) => ms(v == null ? null : v * 1000)
export const megabytes = (v) => (v == null ? '–' : v >= 1000 ? `${(v / 1000).toFixed(1)} GB` : v > 0 && v < 1 ? `${Math.max(1, Math.round(v * 1000))} KB` : `${Math.round(v)} MB`)
export const clock = (ts) => (ts ? new Date(ts * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '–')
export const duration = (s) => (s >= 86400 ? `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h` : s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${Math.floor(s / 60)}m`)

const STATES = {
  done: ['✓', '#0aac23', 'Done'], failed: ['✕', '#dc3c3d', 'Failed'], running: ['●', '#257de0', 'Running'], queued: ['…', '#666666', 'Waiting'], new: ['○', '#666666', 'Not started'],
  loaded: ['✓', '#0aac23', 'Loaded'], ready: ['○', '#666666', 'Ready, loads on first use'], missing: ['✕', '#dc3c3d', 'Missing'], error: ['✕', '#dc3c3d', 'Error'], ok: ['✓', '#0aac23', 'OK'],
  INFO: ['○', '#666666', 'Info'], WARNING: ['!', '#b57700', 'Warning'], ERROR: ['✕', '#dc3c3d', 'Error'], critical: ['✕', '#dc3c3d', 'Critical'], warning: ['!', '#b57700', 'Warning'],
}
export function State({ value }) {
  const [icon, colour, label] = STATES[value] || ['○', '#666666', value]
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden="true" className="font-bold" style={{ color: colour }}>{icon}</span>{label}</span>
}

const TINTS = { coral: 'bg-coral-soft text-coral-dark', sun: 'bg-sun-soft text-sun-dark', sky: 'bg-sky-soft text-sky-dark', accent: 'bg-accent-soft text-accent-dark' }
export function Tile({ label, value, note, icon: Icon, tint = 'accent' }) {
  return <div className="card p-4"><div className="flex items-center gap-2 text-sm font-semibold text-muted">{Icon && <span className={`badge h-8 w-8 rounded-xl ${TINTS[tint]}`}><Icon size={16} aria-hidden="true" /></span>}{label}</div><p className="mt-3 text-3xl font-extrabold">{value}</p>{note && <p className="mt-1 text-xs text-muted">{note}</p>}</div>
}

export function Table({ head, children, empty }) {
  return (
    <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead><tr className="text-xs text-muted">{head.map((h) => <th key={h} scope="col" className="whitespace-nowrap px-4 py-2 font-medium">{h}</th>)}</tr></thead>
      <tbody>{children?.length ? children : <tr><td colSpan={head.length} className="px-4 py-8 text-center text-muted">{empty}</td></tr>}</tbody>
    </table></div>
  )
}
export const Cell = ({ children, className = '' }) => <td className={`border-t border-line px-4 py-2 align-top tabular-nums ${className}`}>{children}</td>

export const DEVICES = { mps: 'Mac graphics', cuda: 'NVIDIA graphics', cpu: 'Processor' }
