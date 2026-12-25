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

/** Shared frame for every public page. */
export default function Site({ children }) {
  return <div className="flex min-h-screen flex-col overflow-x-clip"><Navbar /><main className="flex-1">{children}</main><Footer /></div>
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
    <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
      <div className="relative overflow-hidden rounded-[2rem] bg-coral-soft px-6 py-14 text-center">
        <span className="absolute -left-12 -top-16 h-44 w-44 rounded-full bg-coral/25" aria-hidden="true" />
        <span className="absolute -bottom-20 -right-8 h-56 w-56 rounded-full bg-sun/30" aria-hidden="true" />
        <h2 className="relative text-3xl font-extrabold tracking-tight">{title}</h2>
        <Link to={to} className="btn btn-primary relative mt-7 px-7 py-3.5 text-base">{action} <ArrowRight size={18} aria-hidden="true" /></Link>
      </div>
    </section>
  )
}
