import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, type LeaderboardRow } from '../api'

export function LeaderboardPage() {
  const [params, setParams] = useSearchParams()
  const taskType = params.get('task_type') === 'translation' ? 'translation' : 'generation'
  const [board, setBoard] = useState<LeaderboardRow[] | null>(null)

  useEffect(() => {
    setBoard(null)
    api.getLeaderboard(taskType).then(setBoard)
  }, [taskType])

  return (
    <div>
      <h1>Leaderboard &mdash; {taskType}</h1>
      <div className="tabs">
        <button
          type="button"
          className={'tabbtn' + (taskType === 'generation' ? ' active' : '')}
          onClick={() => setParams({ task_type: 'generation' })}
        >
          Generation
        </button>
        <button
          type="button"
          className={'tabbtn' + (taskType === 'translation' ? ' active' : '')}
          onClick={() => setParams({ task_type: 'translation' })}
        >
          Translation
        </button>
      </div>
      <p className="muted">
        Averaged across every run of this task type you've executed. Sorted by average LLM-judge overall score.
        "Wins" counts how many outputs you've starred as the best for that model.
      </p>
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
            <tr>
              <td colSpan={9} className="muted">
                Loading&hellip;
              </td>
            </tr>
          ) : board.length === 0 ? (
            <tr>
              <td colSpan={9} className="muted">
                No data yet &mdash; run some benchmarks first.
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
  )
}
