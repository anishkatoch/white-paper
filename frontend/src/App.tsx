import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { CloseIcon, HistoryIcon, LogoMark, MenuIcon, MoonIcon, PlayIcon, SunIcon, TrophyIcon } from './components/Icons'
import { applyTheme, getStoredTheme, resolveTheme, setStoredTheme, type Theme } from './theme'

const NAV_ITEMS = [
  { to: '/', end: true, label: 'Run', icon: PlayIcon },
  { to: '/history', end: false, label: 'History', icon: HistoryIcon },
  { to: '/leaderboard?task_type=generation', end: false, label: 'Leaderboard', icon: TrophyIcon },
]

export function App() {
  const [theme, setTheme] = useState<Theme>(resolveTheme)
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    if (getStoredTheme()) applyTheme(theme)
  }, [theme])

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const toggleTheme = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setStoredTheme(next)
    setTheme(next)
  }

  return (
    <>
      <header className="topbar">
        <NavLink to="/" className="brand">
          <LogoMark />
          LLM Bench
        </NavLink>

        <nav className="navlinks">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.label} to={item.to} end={item.end}>
              <item.icon size={16} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            className="iconbtn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={18} />}
          </button>
          <button
            type="button"
            className="iconbtn menubtn"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            <MenuIcon size={20} />
          </button>
        </div>
      </header>

      {menuOpen && (
        <div className="navdrawer" onClick={() => setMenuOpen(false)}>
          <div className="navdrawer-panel" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="iconbtn navdrawer-close" onClick={() => setMenuOpen(false)} aria-label="Close menu">
              <CloseIcon size={20} />
            </button>
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.label} to={item.to} end={item.end}>
                <item.icon size={18} />
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      )}

      <main className="container">
        <Outlet />
      </main>
    </>
  )
}
