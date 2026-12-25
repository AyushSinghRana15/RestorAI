import { useCallback, useEffect, useRef, useState } from 'react'
import Navbar from '../components/Navbar'
import { Notice } from '../components/ui'
import { Jobs, Logs, Models, Overview, System } from '../admin/views'
import { adminGet, adminSend, errorText } from '../services/api'

const TABS = [['overview', 'Overview'], ['jobs', 'Jobs'], ['logs', 'Logs'], ['models', 'Models'], ['system', 'System']]
const RANGES = [[1, 'Last hour'], [24, 'Last 24 hours'], [168, 'Last 7 days'], [336, 'Last 14 days']]
const KEY = 'restorai-admin-token'

function SignIn({ onToken }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try { await adminGet(value.trim(), 'models'); onToken(value.trim()) } catch (err) { setError(errorText(err)) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="card mx-auto mt-16 max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-extrabold">Admin sign-in</h1>
      <p className="text-sm text-muted">Enter the admin token. The server saves it in <code>backend/data/admin_token</code>, unless you set your own.</p>
      <label className="block text-sm">Admin token<input type="password" autoComplete="current-password" className="field mt-1 w-full" value={value} onChange={(e) => setValue(e.target.value)} /></label>
      {error && <Notice tone="error">{error}</Notice>}
      <button className="btn btn-primary w-full" disabled={busy || !value.trim()}>{busy ? 'Checking…' : 'Sign in'}</button>
    </form>
  )
}

export default function Admin() {
  const [token, setToken] = useState(() => sessionStorage.getItem(KEY))
  const [tab, setTab] = useState('overview')
  const [hours, setHours] = useState(24)
  const [live, setLive] = useState(true)
  const [result, setResult] = useState({ tab: '', data: null })
  const [error, setError] = useState('')
  const [jobFilter, setJobFilter] = useState({ status: '', offset: 0 })
  const [logFilter, setLogFilter] = useState({ level: '', q: '' })
  const [open, setOpen] = useState(null)
  const [detail, setDetail] = useState(null)
  const [updated, setUpdated] = useState(null)
  const latest = useRef(0)

  const signIn = (t) => { sessionStorage.setItem(KEY, t); setToken(t); setError('') }
  const signOut = useCallback(() => { sessionStorage.removeItem(KEY); setToken(null); setResult({ tab: '', data: null }) }, [])

  const load = useCallback(async () => {
    const call = ++latest.current
    const params = { hours, ...(tab === 'jobs' ? jobFilter : tab === 'logs' ? logFilter : {}) }
    try {
      const [data, job] = await Promise.all([adminGet(token, tab, params), tab === 'jobs' && open ? adminGet(token, `jobs/${open}`).catch(() => null) : null])
      if (call !== latest.current) return   // a newer request has replaced this one
      setResult({ tab, data }); setDetail(job); setError(''); setUpdated(new Date())
    } catch (err) {
      if (call !== latest.current) return
      if (err.response?.status === 401) signOut()
      else setError(errorText(err))
    }
  }, [token, tab, hours, jobFilter, logFilter, open, signOut])

  useEffect(() => {
    if (!token) return
    load()
    if (!live) return
    const timer = setInterval(() => { if (!document.hidden) load() }, 5000)
    return () => clearInterval(timer)
  }, [token, live, load])

  const act = async (method, path) => {
    try { await adminSend(token, method, path); await load() } catch (err) { setError(errorText(err)) }
  }
  const data = result.tab === tab ? result.data : null
  const toggle = (id) => { setDetail(null); setOpen(id) }

  if (!token) return <div className="min-h-screen"><Navbar /><main className="px-4"><SignIn onToken={signIn} /></main></div>
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-3xl font-extrabold">Admin</h1>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Sections">{TABS.map(([key, label]) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className={`rounded-full px-4 py-2 text-sm font-bold ${tab === key ? 'bg-accent text-white' : 'text-muted hover:bg-white hover:text-ink'}`}>{label}</button>)}</div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          {tab !== 'models' && <select aria-label="Time period" className="field" value={hours} onChange={(e) => { setHours(Number(e.target.value)); setJobFilter((f) => ({ ...f, offset: 0 })) }}>{RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
          <label className="flex items-center gap-2"><input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} /> Update every 5 seconds</label>
          {updated && <span className="text-muted">Updated {updated.toLocaleTimeString()}</span>}
          <button type="button" className="ml-auto text-muted underline hover:text-ink" onClick={signOut}>Sign out</button>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        {!data ? !error && <p className="text-muted">Loading…</p> : <>
          {tab === 'overview' && <Overview data={data} hours={hours} />}
          {tab === 'jobs' && <Jobs data={data} filter={jobFilter} setFilter={setJobFilter} open={open} setOpen={toggle} detail={detail}
            onRetry={(id) => act('post', `jobs/${id}/retry`)}
            onDelete={(id) => { if (window.confirm('Delete this job and its photos? This cannot be undone.')) { setOpen(null); act('delete', `jobs/${id}`) } }} />}
          {tab === 'logs' && <Logs data={data} filter={logFilter} setFilter={setLogFilter} />}
          {tab === 'models' && <Models data={data} />}
          {tab === 'system' && <System data={data} hours={hours} />}
        </>}
      </main>
    </div>
  )
}
