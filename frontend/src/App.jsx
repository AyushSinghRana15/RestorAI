import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import Landing from './pages/Landing'

const PAGES = {
  '/': ['RestorAI: repair and recolour old photos', Landing],
  '/how-it-works': ['How it works', lazy(() => import('./pages/HowItWorks'))],
  '/about': ['About', lazy(() => import('./pages/About'))],
  '/help': ['Help', lazy(() => import('./pages/Help'))],
  '/privacy': ['Privacy', lazy(() => import('./pages/Privacy'))],
  '/dashboard': ['Restore a photo', lazy(() => import('./pages/Dashboard'))],
  '/admin': ['Admin', lazy(() => import('./pages/Admin'))],
}
const NotFound = lazy(() => import('./pages/NotFound'))

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    const title = PAGES[pathname]?.[0] || 'Page not found'
    document.title = pathname === '/' ? title : `${title} | RestorAI`
  }, [pathname])
  return (
    <Suspense fallback={<p className="p-8 text-muted">Loading…</p>}>
      <Routes>
        {Object.entries(PAGES).map(([path, [, Page]]) => <Route key={path} path={path} element={<Page />} />)}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
