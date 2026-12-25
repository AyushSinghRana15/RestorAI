import { useEffect, useState } from 'react'
import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider'
import { Download, Eraser, Maximize2, Palette, Smile, Sparkles } from 'lucide-react'
import { Notice, Slider } from '../components/ui'
import { errorText, noteExport, startRestore } from '../services/api'

const STAGES = { repair: 'Repairing cracks', colour: 'Restoring colour', faces: 'Sharpening faces', upscale: 'Enlarging the photo' }
const MODES = [
  ['auto', 'Balanced', 'Keeps faded colours and fills in what is missing'],
  ['faithful', 'Only existing colour', 'Strengthens faded colours without guessing'],
  ['ai', 'All new colour', 'Ignores faded colours; best for black and white'],
]
const DEFAULTS = { repair: true, colour: true, colour_mode: 'auto', colour_strength: 80, faces: false, upscale: false }

function Heading({ icon: Icon, tint, children }) {
  return <span className="flex items-center gap-2 font-bold"><span className={`badge h-7 w-7 rounded-lg ${tint}`}><Icon size={15} aria-hidden="true" /></span>{children}</span>
}

export default function RestoreStep({ job, onJob, onNext }) {
  const [options, setOptions] = useState({ ...DEFAULTS, ...job.options })
  const [error, setError] = useState('')
  const [compare, setCompare] = useState('original')
  const busy = job.status === 'queued' || job.status === 'running'
  const set = (key, value) => setOptions((o) => ({ ...o, [key]: value }))
  const done = job.status === 'done' && job.images.final
  const before = job.images[compare] || job.images.original

  useEffect(() => { if (!job.images[compare]) setCompare('original') }, [job.images, compare])

  const start = async () => {
    setError('')
    try { onJob(await startRestore(job.id, options)) } catch (err) { setError(errorText(err)) }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-4">
        <div className="card overflow-hidden bg-mat">
          {done ? (
            <ReactCompareSlider className="mx-auto max-h-[70vh]" style={{ aspectRatio: `${job.width}/${job.height}`, maxWidth: `${(70 * job.width) / job.height}vh` }}
              itemOne={<ReactCompareSliderImage src={before} alt="Before" />}
              itemTwo={<ReactCompareSliderImage src={job.images.final} alt="After" />} />
          ) : (
            <img src={job.images.original} alt="Your photo" className={`mx-auto max-h-[70vh] ${busy ? 'opacity-60' : ''}`} />
          )}
        </div>
        {done && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">Compare the result with</span>
            {[['original', 'Original'], ['repaired', 'After crack repair']].filter(([k]) => job.images[k]).map(([k, label]) => (
              <button key={k} type="button" aria-pressed={compare === k} className={`btn px-3 py-1 ${compare === k ? 'btn-on' : ''}`} onClick={() => setCompare(k)}>{label}</button>
            ))}
            {job.seconds != null && <span className="ml-auto text-muted">Took {job.seconds}s</span>}
          </div>
        )}
        {busy && (
          <div className="card p-4" role="status">
            <div className="mb-2 flex justify-between text-sm">
              <span className="font-medium">{job.status === 'queued' ? (job.ahead ? `Waiting: ${job.ahead} photo${job.ahead > 1 ? 's' : ''} ahead of yours` : 'Starting…') : STAGES[job.stage] || 'Starting…'}</span>
              <span className="tabular-nums text-muted">{job.progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-accent-soft"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.max(4, job.progress)}%` }} /></div>
          </div>
        )}
        {job.status === 'failed' && <Notice tone="error">The restoration did not finish. {job.error}</Notice>}
        {done && job.warnings.map((w) => <Notice key={w} tone="warning">{w}</Notice>)}
      </div>

      <div className="space-y-4">
        <fieldset disabled={busy} aria-label="Restoration options" className="card space-y-4 p-5">
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={options.repair} onChange={(e) => set('repair', e.target.checked)} /><span><Heading icon={Eraser} tint="bg-coral-soft text-coral-dark">Repair cracks</Heading><span className="text-muted">{job.damage}% of the photo is marked</span></span></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={options.colour} onChange={(e) => set('colour', e.target.checked)} /><span><Heading icon={Palette} tint="bg-sun-soft text-sun-dark">Restore colour</Heading></span></label>
          {options.colour && (
            <div className="space-y-3 border-l-2 border-line pl-4">
              {MODES.map(([value, label, help]) => (
                <label key={value} className="flex items-start gap-2 text-sm">
                  <input type="radio" name="mode" className="mt-1" checked={options.colour_mode === value} onChange={() => set('colour_mode', value)} />
                  <span>{label}<br /><span className="text-muted">{help}</span></span>
                </label>
              ))}
              <Slider label="Colour strength" value={options.colour_strength} onChange={(v) => set('colour_strength', v)} suffix="%" />
            </div>
          )}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={options.faces} onChange={(e) => set('faces', e.target.checked)} /><span><Heading icon={Smile} tint="bg-sky-soft text-sky-dark">Sharpen faces</Heading><span className="text-muted">AI redraws detail, so faces may change slightly</span></span></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={options.upscale} onChange={(e) => set('upscale', e.target.checked)} /><span><Heading icon={Maximize2} tint="bg-accent-soft text-accent-dark">Double the size</Heading><span className="text-muted">The slowest step</span></span></label>
        </fieldset>
        {error && <Notice tone="error">{error}</Notice>}
        <button type="button" className={`btn w-full ${done ? '' : 'btn-primary'}`} disabled={busy || !(options.repair || options.colour || options.faces || options.upscale)} onClick={start}>
          {!busy && <Sparkles size={16} aria-hidden="true" />}{busy ? 'Restoring…' : done ? 'Restore again' : 'Restore photo'}
        </button>
        {done && <>
          <button type="button" className="btn btn-primary w-full" onClick={onNext}><Palette size={16} aria-hidden="true" />Edit colours</button>
          <a className="btn w-full" href={job.images.final} download="restored.png" onClick={() => noteExport(job.id)}><Download size={16} aria-hidden="true" />Download</a>
        </>}
      </div>
    </div>
  )
}
