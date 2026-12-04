import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, type LeaderboardRow } from '../api'
import { TrophyIcon } from '../components/Icons'

export function LeaderboardPage() {
  const [params, setParams] = useSearchParams()
  const taskType = params.get('task_type') === 'translation' ? 'translation' : 'generation'
  const [board, setBoard] = useState<LeaderboardRow[] | null>(null)

  useEffect(() => {
    setBoard(null)
    api.getLeaderboard(taskType).then(setBoard)
  }, [taskType])

  const colCount = 7 + (taskType === 'translation' ? 2 : 0)

  return (
    <div>
      <div className="page-head">
        <h1>Leaderboard &mdash; {taskType}</h1>
      </div>
      <div className="segmented" role="radiogroup" aria-label="Leaderboard task type">
        <button
          type="button"
          role="radio"
          aria-checked={taskType === 'generation'}
          className={taskType === 'generation' ? 'active' : ''}
          onClick={() => setParams({ task_type: 'generation' })}
        >
          Generation
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={taskType === 'translation'}
          className={taskType === 'translation' ? 'active' : ''}
          onClick={() => setParams({ task_type: 'translation' })}
        >
          Translation
        </button>
      </div>
      <p className="muted" style={{ marginTop: 'var(--space-3)' }}>
        Averaged across every run of this task type you've executed. Sorted by average LLM-judge overall score.
        "Wins" counts how many outputs you've starred as the best for that model.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Provider</th>
              <th>Model</th>
              <th>Runs</th>
              <th>Errors</th>
              <th>Wins</th>
              <th>Avg judge overall</th>
              {taskType === 'translation' && (
                <>
                  <th>Avg BLEU</th>
                  <th>Avg chrF</th>
                </>
              )}
              <th>Avg latency</th>
            </tr>
          </thead>
          <tbody>
            {board === null ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i} className="skeleton-row">
                  {Array.from({ length: colCount + 1 }).map((_, j) => (
                    <td key={j}>
                      <div className="skeleton skeleton-line" style={{ width: '70%' }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : board.length === 0 ? (
              <tr>
                <td colSpan={colCount + 1}>
                  <div className="empty-state">
                    <TrophyIcon size={30} />
                    <h3>No data yet</h3>
                    <p>Run some benchmarks first &mdash; the leaderboard fills in as results come in.</p>
                  </div>
                </td>
              </tr>
            ) : (
              board.map((row, i) => (
                <tr key={`${row.provider}:${row.model}`}>
                  <td>{i + 1}</td>
                  <td>
                    <span className="pill">{row.provider}</span>
                  </td>
                  <td>{row.model}</td>
                  <td>{row.runs}</td>
                  <td>{row.errors}</td>
                  <td>{row.wins}</td>
                  <td className="scorebar">{row.avg_judge_overall ?? '-'}</td>
                  {taskType === 'translation' && (
                    <>
                      <td>{row.avg_bleu ?? '-'}</td>
                      <td>{row.avg_chrf ?? '-'}</td>
                    </>
                  )}
                  <td>{row.avg_latency_s != null ? row.avg_latency_s.toFixed(2) + 's' : '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
