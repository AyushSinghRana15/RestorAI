import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import Navbar from './Navbar'

export const REPO = 'https://github.com/AyushSinghRana15/RestorAI'
const footLink = 'text-[#d8ece8] hover:text-white hover:underline'

export function Footer() {
  return (
    <footer className="bg-accent-dark text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.6fr_1fr_1fr]">
        <div>
          <p className="flex items-center gap-2.5 text-xl font-extrabold"><img src="/favicon.svg" alt="" className="h-9 w-9" />RestorAI</p>
          <p className="mt-3 max-w-xs text-[#d8ece8]">Mending old photos, so the stories in them can be shared again.</p>
        </div>
        <nav aria-label="Restore"><h2 className="font-extrabold">Restore</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className={footLink} to="/dashboard">Restore a photo</Link></li>
            <li><Link className={footLink} to="/dashboard?sample=1">Try our sample</Link></li>
            <li><Link className={footLink} to="/how-it-works">How it works</Link></li>
          </ul></nav>
        <nav aria-label="RestorAI"><h2 className="font-extrabold">RestorAI</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className={footLink} to="/about">About</Link></li>
            <li><Link className={footLink} to="/help">Help</Link></li>
            <li><Link className={footLink} to="/privacy">Privacy</Link></li>
            <li><a className={footLink} href={REPO} target="_blank" rel="noreferrer">Source code</a></li>
            <li><Link className={footLink} to="/admin">Admin</Link></li>
          </ul></nav>
      </div>
    </footer>
  )
}

/** Shared frame for every public page. `top` colours the strip behind the menu. */
export default function Site({ children, top = '' }) {
  return <div className="flex min-h-screen flex-col overflow-x-clip"><div className={top}><Navbar /></div><main className="flex-1">{children}</main><Footer /></div>
}

/** Decorative top edge for a coloured section. Give it the section's colour as a text colour. */
export function Edge({ shape = 'wave', className }) {
  if (shape === 'scallop') return <div aria-hidden="true" className={`scallop absolute inset-x-0 bottom-full -mb-px ${className}`} />
  return (
    <svg aria-hidden="true" viewBox="0 0 1440 80" preserveAspectRatio="none" className={`absolute inset-x-0 bottom-full -mb-px h-10 w-full sm:h-20 ${className}`}>
      <path fill="currentColor" d="M0 44C240 4 420 0 720 34s500 44 720 6v41H0z" />
    </svg>
  )
}

export function PageTitle({ title, children }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-14 pt-10 text-center sm:px-6 sm:pt-16">
      <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">{title}</h1>
      <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-muted">{children}</p>
    </div>
  )
}

export function Invite({ title, action = 'Restore a photo', to = '/dashboard' }) {
  return (
    <section className="relative mt-16 bg-coral px-4 py-20 text-center">
      <Edge shape="scallop" className="text-coral" />
      <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h2>
      <Link to={to} className="btn btn-primary mt-8 border-accent-dark bg-accent-dark px-8 py-4 text-base">{action} <ArrowRight size={18} aria-hidden="true" /></Link>
    </section>
  )
}
