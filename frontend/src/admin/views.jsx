import { Fragment, useState } from 'react'
import { CheckCircle2, Clock, Cpu, HardDrive, ImageUp, Inbox, MemoryStick, Network, Sparkles, Timer, Zap } from 'lucide-react'
import { BarRow, COLOURS, TimeChart } from './charts'
import { Cell, DEVICES, STAGE_NAMES, State, Table, Tile, clock, duration, megabytes, ms, seconds } from './parts'

export function Overview({ data, hours }) {
  const t = data.totals, finished = t.done + t.failed
  const slowest = Math.max(1, ...data.stages.map((s) => s.median || 0))
  const chart = { points: data.series, hours, span: data.bucket_seconds }
  return (
    <div className="space-y-6">
      <section aria-label="Alerts" className="space-y-2">
        {data.alerts.length === 0 ? <p className="card px-4 py-3 text-sm"><State value="ok" /> <span className="text-muted">No problems right now</span></p>
          : data.alerts.map((a) => <div key={a.title} className="card px-4 py-3 text-sm" style={{ borderColor: a.level === 'critical' ? '#dc3c3d' : '#e3b341' }}><State value={a.level} /> <b className="ml-2 font-medium">{a.title}</b> <span className="text-muted">{a.detail}</span></div>)}
      </section>
      <section aria-label="Totals" className="grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-6">
        <Tile label="Photos uploaded" icon={ImageUp} tint="sky" value={t.uploads} note={`${t.exports} download${t.exports === 1 ? '' : 's'}`} />
        <Tile label="Restorations" icon={Sparkles} tint="coral" value={finished} note={`${t.failed} failed`} />
        <Tile label="Success rate" icon={CheckCircle2} tint="accent" value={finished ? `${Math.round((t.done / finished) * 100)}%` : '–'} />
        <Tile label="Typical time" icon={Timer} tint="sun" value={seconds(t.median_seconds)} note={`Slowest 5%: ${seconds(t.p95_seconds)}`} />
        <Tile label="In the queue" icon={Inbox} tint="sky" value={t.waiting} note={t.running ? '1 running now' : 'None running'} />
        <Tile label="API requests" icon={Network} tint="coral" value={t.requests.toLocaleString()} note={`${t.server_errors} server errors`} />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <TimeChart {...chart} title="Restorations" kind="column" whole series={[{ key: 'done', label: 'Done', colour: COLOURS.blue }, { key: 'failed', label: 'Failed', colour: COLOURS.critical }]} />
        <TimeChart {...chart} title="API response time, slowest 5%" format={ms} series={[{ key: 'p95', label: '95th percentile', colour: COLOURS.blue }]} />
      </div>
      <section className="card"><h3 className="px-5 pt-5 font-extrabold">Time spent in each step</h3>
        <Table head={['Step', 'Typical time', '', 'Slowest 5%', 'Runs', 'Failed']}>
          {data.stages.map((s) => <tr key={s.name}><Cell>{STAGE_NAMES[s.name]}</Cell><Cell className="whitespace-nowrap">{ms(s.median)}</Cell><Cell className="w-1/3"><BarRow value={s.median} max={slowest} /></Cell><Cell>{ms(s.p95)}</Cell><Cell>{s.runs}</Cell><Cell>{s.failed}</Cell></tr>)}
        </Table></section>
      <section className="card"><h3 className="px-5 pt-5 font-extrabold">API requests by address</h3>
        <Table head={['Request', 'Count', 'Errors', 'Typical time', 'Slowest 5%']} empty="No requests in this period">
          {data.routes.map((r) => <tr key={r.method + r.route}><Cell><code className="text-xs">{r.method} {r.route}</code></Cell><Cell>{r.count}</Cell><Cell>{r.errors}</Cell><Cell>{ms(r.median)}</Cell><Cell>{ms(r.p95)}</Cell></tr>)}
        </Table></section>
    </div>
  )
}

function JobDetail({ detail, onRetry, onDelete }) {
  if (!detail) return <p className="p-4 text-sm text-muted">Loading…</p>
  const { job, spans, logs } = detail
  const busy = job.status === 'queued' || job.status === 'running'
  const run = spans.filter((s) => job.started && s.started >= job.started - 0.01)
  const total = Math.max(1, ...run.map((s) => (s.started - job.started) * 1000 + s.ms))
  return (
    <div className="space-y-4 bg-page p-4 text-sm">
      {job.error && <p><State value="failed" /> {job.error}</p>}
      {job.warnings.map((w) => <p key={w}><State value="WARNING" /> {w}</p>)}
      <div>
        <h4 className="mb-2 font-medium">Timeline of the last run</h4>
        {run.length === 0 ? <p className="text-muted">Not restored yet</p> : run.map((s, i) => (
          <div key={i} className="grid grid-cols-[110px_1fr_70px] items-center gap-3 py-1">
            <span>{STAGE_NAMES[s.name]}</span>
            <div className="relative h-3 rounded bg-white"><div className="absolute h-full rounded" title={`${STAGE_NAMES[s.name]}: ${ms(s.ms)}`} style={{ left: `${((s.started - job.started) * 1000 / total) * 100}%`, width: `max(3px, ${(s.ms / total) * 100}%)`, background: s.status === 'ok' ? COLOURS.blue : COLOURS.critical }} /></div>
            <span className="text-right tabular-nums">{ms(s.ms)}{s.status !== 'ok' && ' ✕'}</span>
          </div>
        ))}
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-1 text-muted">
        <div>Size: {job.width} x {job.height}, {megabytes(job.bytes / 1e6)}</div><div>Marked as cracks: {job.damage ?? '–'}%</div>
        {job.options.colour && <div>Colour: {job.options.colour_mode}, {job.options.colour_strength}%</div>}
        {job.details.surviving_colour != null && <div>Surviving colour score: {job.details.surviving_colour}</div>}
        {job.details.faces != null && <div>Faces found: {job.details.faces}</div>}<div>Downloads: {job.exports}</div>
      </dl>
      {logs.length > 0 && <div className="max-h-48 overflow-auto rounded border border-line bg-white p-3 font-mono text-xs">{logs.map((l) => <p key={l.id} className="whitespace-pre-wrap">{clock(l.ts)} {l.level} {l.message}</p>)}</div>}
      <div className="flex gap-2">
        <button type="button" className="btn" disabled={busy || !Object.keys(job.options).length} onClick={onRetry}>Run again</button>
        <button type="button" className="btn" disabled={job.status === 'running'} onClick={onDelete}>Delete job</button>
      </div>
    </div>
  )
}

export function Jobs({ data, filter, setFilter, open, setOpen, detail, onRetry, onDelete }) {
  const size = 25
  return (
    <section className="card">
      <div className="flex flex-wrap items-center gap-3 p-4">
        <label className="text-sm">Status <select className="field ml-2" value={filter.status} onChange={(e) => setFilter({ status: e.target.value, offset: 0 })}>
          <option value="">All</option><option value="done">Done</option><option value="failed">Failed</option><option value="running">Running</option><option value="queued">Waiting</option><option value="new">Not started</option></select></label>
        <span className="text-sm text-muted">{data.total} job{data.total === 1 ? '' : 's'}. Photos are not shown here, to protect people's privacy.</span>
      </div>
      <Table head={['Job', 'Uploaded', 'Status', 'Time taken', 'Size', 'Cracks', '']} empty="No jobs in this period">
        {data.jobs.map((j) => (
          <Fragment key={j.id}>
            <tr><Cell><code className="text-xs">{j.id.slice(0, 8)}</code></Cell><Cell className="whitespace-nowrap">{clock(j.created)}</Cell>
              <Cell><State value={j.status} />{j.status === 'running' && ` ${j.progress}%`}{j.warnings.length > 0 && <span className="ml-3 text-muted">{j.warnings.length} warning{j.warnings.length > 1 && 's'}</span>}</Cell>
              <Cell>{j.finished && j.started ? seconds(j.finished - j.started) : '–'}</Cell><Cell className="whitespace-nowrap">{j.width} x {j.height}</Cell><Cell>{j.damage ?? '–'}%</Cell>
              <Cell className="text-right"><button type="button" aria-expanded={open === j.id} className="text-accent underline" onClick={() => setOpen(open === j.id ? null : j.id)}>{open === j.id ? 'Close' : 'Details'}</button></Cell></tr>
            {open === j.id && <tr><td colSpan={7}><JobDetail detail={detail} onRetry={() => onRetry(j.id)} onDelete={() => onDelete(j.id)} /></td></tr>}
          </Fragment>
        ))}
      </Table>
      {data.total > size && <div className="flex items-center justify-end gap-2 border-t border-line p-3 text-sm">
        <span className="text-muted">{filter.offset + 1} to {Math.min(data.total, filter.offset + size)} of {data.total}</span>
        <button type="button" className="btn" disabled={filter.offset === 0} onClick={() => setFilter({ ...filter, offset: filter.offset - size })}>Previous</button>
        <button type="button" className="btn" disabled={filter.offset + size >= data.total} onClick={() => setFilter({ ...filter, offset: filter.offset + size })}>Next</button></div>}
    </section>
  )
}

export function Logs({ data, filter, setFilter }) {
  const [text, setText] = useState(filter.q)
  return (
    <section className="card">
      <form className="flex flex-wrap items-center gap-3 p-4" onSubmit={(e) => { e.preventDefault(); setFilter({ ...filter, q: text }) }}>
        <label className="text-sm">Level <select className="field ml-2" value={filter.level} onChange={(e) => setFilter({ ...filter, level: e.target.value })}><option value="">All</option><option value="ERROR">Errors</option><option value="WARNING">Warnings</option><option value="INFO">Info</option></select></label>
        <input className="field w-64" type="search" aria-label="Search logs" placeholder="Search text or job number" value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value) setFilter({ ...filter, q: '' }) }} />
        <button className="btn">Search</button>
      </form>
      <Table head={['Time', 'Level', 'Job', 'Message']} empty="No matching log entries">
        {data.map((l) => <tr key={l.id}><Cell className="whitespace-nowrap">{clock(l.ts)}</Cell><Cell><State value={l.level} /></Cell><Cell><code className="text-xs">{l.job_id?.slice(0, 8) || '–'}</code></Cell><Cell className="w-full"><pre className="max-h-40 overflow-auto whitespace-pre-wrap font-sans">{l.message}</pre></Cell></tr>)}
      </Table>
    </section>
  )
}

export function Models({ data }) {
  return (
    <section className="card"><Table head={['Model', 'Used for', 'Status', 'Runs on', 'Load time', 'Uses since start', 'File size']}>
      {data.map((m) => <tr key={m.key}><Cell className="font-medium">{m.label}</Cell><Cell>{m.purpose}</Cell><Cell><State value={m.state} />{m.error && <p className="text-xs text-muted">{m.error}</p>}</Cell><Cell>{DEVICES[m.device] || m.device || '–'}</Cell><Cell>{seconds(m.load_seconds)}</Cell><Cell>{m.uses}</Cell><Cell>{megabytes(m.size / 1e6)}</Cell></tr>)}
    </Table></section>
  )
}

export function System({ data, hours }) {
  const now = data.latest, chart = { points: data.points, hours }
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Tile label="Processor" icon={Cpu} tint="coral" value={now ? `${Math.round(now.cpu)}%` : '–'} note={data.platform} />
        <Tile label="Memory" icon={MemoryStick} tint="sun" value={now ? `${Math.round(now.memory)}%` : '–'} note="Whole computer" />
        <Tile label="Free disk space" icon={HardDrive} tint="sky" value={now ? `${Math.round(now.disk_free_gb)} GB` : '–'} />
        <Tile label="AI runs on" icon={Zap} tint="accent" value={DEVICES[data.device] || data.device} note={`Python ${data.python}`} />
        <Tile label="Running for" icon={Clock} tint="coral" value={duration(data.uptime_seconds)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <TimeChart {...chart} title="Processor and memory use" max={100} format={(v) => `${v}%`} series={[{ key: 'cpu', label: 'Processor', colour: COLOURS.blue }, { key: 'memory', label: 'Memory', colour: COLOURS.orange }]} />
        <TimeChart {...chart} title="RestorAI memory" format={megabytes} series={[{ key: 'app_mb', label: 'App', colour: COLOURS.blue }, { key: 'gpu_mb', label: 'Graphics', colour: COLOURS.orange }]} />
        <TimeChart {...chart} title="Photos waiting" whole series={[{ key: 'waiting', label: 'Waiting', colour: COLOURS.blue }]} />
        <TimeChart {...chart} title="Free disk space" format={(v) => `${v} GB`} series={[{ key: 'disk_free_gb', label: 'Free', colour: COLOURS.blue }]} />
      </div>
    </div>
  )
}
