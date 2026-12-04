import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import { App } from './App'
import { HistoryPage } from './pages/HistoryPage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { RunDetailPage } from './pages/RunDetailPage'
import { RunPage } from './pages/RunPage'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<RunPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="history/:runId" element={<RunDetailPage />} />
          <Route path="leaderboard" element={<LeaderboardPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
