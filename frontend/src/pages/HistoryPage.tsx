import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type RunSummary } from '../api'

export function HistoryPage() {
  const [runs, setRuns] = useState<RunSummary[] | null>(null)

  useEffect(() => {
    api.getHistory().then(setRuns)
  }, [])

  return (
    <div>
      <h1>History</h1>
      <p className="muted">
        "Avg judge" is the LLM-judge's overall 1-10 score (relevance/correctness for generation,
        accuracy/nativeness for translation) &mdash; a quick read on whether the model actually
        followed the prompt. "Preview" shows one real output from that run; open a run for the
        full side-by-side table with every model's output and scores.
      </p>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>When</th>
            <th>Task</th>
            <th>Prompt / source</th>
            <th>Models</th>
            <th>Judge model</th>
            <th>Avg judge</th>
            <th>Preview output</th>
          </tr>
        </thead>
        <tbody>
          {runs === null ? (
            <tr>
              <td colSpan={8} className="muted">
                Loading&hellip;
              </td>
            </tr>
          ) : runs.length === 0 ? (
            <tr>
              <td colSpan={8} className="muted">
                No runs yet.
              </td>
            </tr>
          ) : (
            runs.map((run) => (
              <tr key={run.id}>
                <td>
                  <Link to={`/history/${run.id}`}>#{run.id}</Link>
                </td>
                <td className="muted">{run.created_at}</td>
                <td>{run.task_type}</td>
                <td className="outputcell" style={{ maxWidth: 280 }}>
                  {run.source_text}
                </td>
                <td style={{ maxWidth: 220 }}>
                  {run.models.map((m, i) => (
                    <div key={i} className={m.error ? 'err' : undefined} style={{ fontSize: '0.82rem' }}>
                      <span className="pill">{m.provider}</span>
                      {m.model}
                      {m.error ? ' (failed)' : ''}
                    </div>
                  ))}
                </td>
                <td>
                  {run.judge_model ? (
                    <>
                      <span className="pill">{run.judge_provider}</span>
                      {run.judge_model}
                    </>
                  ) : (
                    <span className="muted">none</span>
                  )}
                </td>
                <td className="scorebar">{run.avg_judge_overall != null ? `${run.avg_judge_overall}/10` : '-'}</td>
                <td className="outputcell" style={{ maxWidth: 280 }}>
                  {run.preview_output ? (
                    <>
                      <span className="pill">{run.preview_model}</span>
                      <br />
                      {run.preview_output}
                      {(run.preview_output?.length ?? 0) >= 200 ? '…' : ''}
                    </>
                  ) : (
                    <span className="muted">no successful output</span>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
