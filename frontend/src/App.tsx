import { NavLink, Outlet } from 'react-router-dom'

export function App() {
  return (
    <>
      <nav className="topnav">
        <NavLink to="/" className="brand">
          LLM Bench
        </NavLink>
        <NavLink to="/" end>
          Run
        </NavLink>
        <NavLink to="/history">History</NavLink>
        <NavLink to="/leaderboard?task_type=generation">Leaderboard: Generation</NavLink>
        <NavLink to="/leaderboard?task_type=translation">Leaderboard: Translation</NavLink>
      </nav>
      <main className="container">
        <Outlet />
      </main>
    </>
  )
}
