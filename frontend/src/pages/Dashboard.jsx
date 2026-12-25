import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, Check, ImagePlus, Palette, ScanSearch, Sparkles, Trash2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import { Notice } from '../components/ui'
import CrackStep from '../studio/CrackStep'
import RestoreStep from '../studio/RestoreStep'
import ColourStep from '../studio/ColourStep'
import { deleteJob, errorText, getJob, uploadPhoto } from '../services/api'

const STEPS = [['photo', 'Photo', Camera], ['cracks', 'Cracks', ScanSearch], ['restore', 'Restore', Sparkles], ['colours', 'Colours', Palette]]

function UploadStep({ onFile, onSample, busy }) {
  const [over, setOver] = useState(false)
  return (
    <div className="mx-auto max-w-3xl pt-4">
      <div className="mb-8 text-center">
        <h2 className="text-4xl font-extrabold tracking-tight">Let’s mend a memory</h2>
        <p className="mt-2 text-muted">Start with a scan, or a photo of the print taken in good light.</p>
      </div>
      <label onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy && e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]) }}
        className={`flex cursor-pointer select-none flex-col items-center rounded-[2rem] border-[3px] border-dashed px-6 py-16 text-center transition focus-within:border-accent ${over ? 'border-accent bg-accent-soft' : 'border-[#e6cfb4] bg-white hover:border-accent'}`}>
        <span className={`badge h-20 w-20 rounded-3xl bg-coral-soft text-coral-dark ${busy ? 'animate-pulse' : ''}`}>{busy ? <ScanSearch size={36} aria-hidden="true" /> : <ImagePlus size={36} aria-hidden="true" />}</span>
        <span className="mt-5 text-xl font-extrabold" role="status">{busy ? 'Looking for cracks…' : 'Drop your photo here'}</span>
        <span className="mt-1 text-sm text-muted">JPG, PNG or WEBP, up to 20 MB</span>
        <span className={`btn btn-primary mt-6 px-7 py-3 text-base ${busy ? 'opacity-50' : ''}`}>Choose a photo</span>
        <input type="file" accept=".jpg,.jpeg,.png,.webp" disabled={busy} className="sr-only" onChange={(e) => { if (e.target.files[0]) onFile(e.target.files[0]); e.target.value = '' }} />
      </label>
      <button type="button" disabled={busy} onClick={onSample} className="card mx-auto mt-6 flex items-center gap-4 p-3 pr-6 text-left transition hover:border-accent disabled:opacity-50">
        <img src="/samples/cat-damaged.jpg" alt="" className="h-14 w-20 rounded-xl object-cover" />
        <span><b className="font-bold">No photo handy?</b><br /><span className="text-sm text-muted">Try it with this cracked cat photo</span></span>
      </button>
    </div>
  )
}

export default function Dashboard() {
  const [params, setParams] = useSearchParams()
  const id = params.get('photo')
  const wanted = params.get('step') || 'cracks'
  const [job, setJob] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const go = useCallback((step, photo = id) => setParams(photo ? { photo, step } : {}), [id, setParams])

  const current = !id ? 'photo' : wanted === 'colours' && !job?.images.final ? 'restore' : wanted
  const active = job && (job.status === 'queued' || job.status === 'running')

  useEffect(() => {
    if (!id) { setJob(null); return }
    if (job?.id === id) return
    getJob(id).then((j) => { setJob(j); setError('') }).catch((err) => {
      setError(errorText(err))
      if (err.response?.status === 404) setParams({})
    })
  }, [id, job, setParams])

  useEffect(() => {
    if (!active) return
    let live = true, timer
    const poll = async () => {
      try { const j = await getJob(job.id); if (live) { setJob(j); setError('') } } catch (err) { if (live) setError(errorText(err)) }
      if (live) timer = setTimeout(poll, 1000)
    }
    timer = setTimeout(poll, 700)
    return () => { live = false; clearTimeout(timer) }
  }, [active, job?.id])

  const upload = async (file) => {
    setBusy(true); setError('')
    try { const j = await uploadPhoto(file); setJob(j); go('cracks', j.id) } catch (err) { setError(errorText(err)) } finally { setBusy(false) }
  }
  const trySample = async () => {
    const res = await fetch('/samples/cat-damaged.jpg')
    upload(new File([await res.blob()], 'sample.jpg', { type: 'image/jpeg' }))
  }
  const sampled = useRef(false)
  useEffect(() => {
    if (params.get('sample') && !id && !sampled.current) { sampled.current = true; trySample() }
  })
  const remove = async () => {
    if (!window.confirm('Delete this photo and its results from the server? This cannot be undone.')) return
    try { await deleteJob(job.id); setParams({}) } catch (err) { setError(errorText(err)) }
  }
  const at = STEPS.findIndex(([key]) => key === current)
  const reachable = (key) => key === 'photo' || (job && !active && (key !== 'colours' || job.images.final))

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="sr-only">Restore a photo</h1>
          <ol className="flex flex-wrap items-center gap-1 text-sm">
            {STEPS.map(([key, label, Icon], i) => (
              <li key={key} className="flex items-center gap-1">
                {i > 0 && <span className="h-0.5 w-3 rounded bg-[#e6cfb4] sm:w-8" aria-hidden="true" />}
                <button type="button" aria-current={current === key ? 'step' : undefined} disabled={!reachable(key) || current === key}
                  onClick={() => (key === 'photo' ? setParams({}) : go(key))}
                  className={`flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 font-bold transition ${current === key ? 'bg-white text-ink shadow-soft' : 'text-muted enabled:hover:bg-white enabled:hover:text-ink disabled:opacity-60'}`}>
                  <span className={`badge h-8 w-8 rounded-full ${current === key ? 'bg-accent text-white' : i < at ? 'bg-accent-soft text-accent-dark' : 'bg-mat text-muted'}`}>{i < at ? <Check size={16} aria-hidden="true" /> : <Icon size={16} aria-hidden="true" />}</span>
                  <span className={current === key ? '' : 'sr-only sm:not-sr-only'}>{label}</span></button>
              </li>
            ))}
          </ol>
          {job && id && <button type="button" className="flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink disabled:opacity-50" disabled={active} onClick={remove}><Trash2 size={15} aria-hidden="true" />Delete photo</button>}
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        {current === 'photo' && <UploadStep onFile={upload} onSample={trySample} busy={busy} />}
        {id && !job && !error && <p className="text-muted">Opening your photo…</p>}
        {job && id && current === 'cracks' && <CrackStep job={job} onJob={setJob} onNext={() => go('restore')} />}
        {job && id && current === 'restore' && <RestoreStep key={job.id} job={job} onJob={setJob} onNext={() => go('colours')} />}
        {job && id && current === 'colours' && <ColourStep key={job.images.final} job={job} />}
      </main>
    </div>
  )
}
