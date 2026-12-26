import { useEffect, useState } from 'react'
import { NavLink, Link, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'

const PAGES = [['/', 'Home'], ['/how-it-works', 'How it works'], ['/about', 'About'], ['/help', 'Help']]
const link = ({ isActive }) => `rounded-full px-4 py-2 text-sm font-bold transition ${isActive ? 'bg-accent-soft text-accent-dark' : 'text-ink/80 hover:bg-white hover:text-ink'}`

export default function Navbar() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [pathname])

  return (
    <header className="relative z-30" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <nav aria-label="Main" className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight"><img src="/favicon.svg" alt="" className="h-9 w-9" />RestorAI</Link>
        <div className="hidden items-center gap-1 md:flex">
          {PAGES.map(([to, label]) => <NavLink key={to} to={to} end className={link}>{label}</NavLink>)}
          {pathname !== '/dashboard' && <Link to="/dashboard" className="btn btn-primary ml-3">Restore a photo</Link>}
        </div>
        <button type="button" className="btn px-3 md:hidden" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
          {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}Menu
        </button>
      </nav>
      {open && (
        <div id="menu" className="card absolute inset-x-4 top-full flex flex-col gap-1 p-3 shadow-print md:hidden">
          {PAGES.map(([to, label]) => <NavLink key={to} to={to} end className={link}>{label}</NavLink>)}
          <Link to="/dashboard" className="btn btn-primary mt-2 py-3">Restore a photo</Link>
        </div>
      )}
    </header>
  )
}
