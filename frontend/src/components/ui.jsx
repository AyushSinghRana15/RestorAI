import { useId } from 'react'

export function Notice({ tone = 'info', children, action }) {
  const tones = {
    info: 'border-line bg-white', warning: 'border-sun bg-sun-soft', error: 'border-[#dc3c3d] bg-[#fdeeee]',
  }
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${tones[tone]}`}>
      <div>{children}</div>{action}
    </div>
  )
}

export function Slider({ label, value, onChange, min = 0, max = 100, suffix = '', ...rest }) {
  const id = useId()
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm font-semibold">
        <label htmlFor={id}>{label}</label>
        <span className="tabular-nums text-muted">{value}{suffix}</span>
      </div>
      <input id={id} type="range" className="w-full" min={min} max={max} value={value}
        onChange={(e) => onChange(Number(e.target.value))} {...rest} />
    </div>
  )
}
