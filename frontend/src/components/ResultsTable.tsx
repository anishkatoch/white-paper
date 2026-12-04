import { useState } from 'react'
import { api, type Run } from '../api'

type Props = { run: Run }

export function ResultsTable({ run }: Props) {
  const [best, setBest] = useState<Record<number, boolean>>(
    Object.fromEntries(run.results.map((r) => [r.id, !!r.is_best])),
  )
  const [busy, setBusy] = useState<number | null>(null)

  const toggleBest = async (resultId: number) => {
    const next = !best[resultId]
    setBusy(resultId)
    try {
      await api.markBest(resultId, next)
      setBest((b) => ({ ...b, [resultId]: next }))
    } catch (err) {
      alert('Could not save: ' + (err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const isTranslation = run.task_type === 'translation'

  return (
    <div>
      <h2>
        Results &mdash; run #{run.id} ({run.task_type})
      </h2>
      <p className="muted">
        Judge: {run.judge_provider || 'none'} / {run.judge_model || '-'}
      </p>

      <table>
        <thead>
          <tr>
            <th>Best</th>
            <th>Model</th>
            <th>Output</th>
            <th>Characters</th>
            <th>Latency</th>
            <th>Tokens (in/out)</th>
            {isTranslation && (
              <>
                <th>BLEU</th>
                <th>chrF</th>
              </>
            )}
            <th>Judge scores</th>
          </tr>
        </thead>
        <tbody>
          {run.results.map((r) => (
            <tr key={r.id}>
              <td>
                <button
                  type="button"
                  className={'starbtn' + (best[r.id] ? ' active' : '')}
                  disabled={busy === r.id}
                  title={best[r.id] ? 'Marked as best — click to unmark' : 'Mark this output as the best'}
                  onClick={() => toggleBest(r.id)}
                >
                  {best[r.id] ? '★' : '☆'}
                </button>
              </td>
              <td>
                <span className="pill">{r.provider}</span>
                <br />
                {r.model}
              </td>
              <td className="outputcell">
                {r.error ? <span className="err">ERROR: {r.error}</span> : r.output_text}
              </td>
              <td>{r.output_text ? r.output_text.length : '-'}</td>
              <td>{r.latency_s != null ? r.latency_s.toFixed(2) + 's' : '-'}</td>
              <td>
                {r.input_tokens ?? '-'} / {r.output_tokens ?? '-'}
              </td>
              {isTranslation && (
                <>
                  <td>{r.bleu ?? '-'}</td>
                  <td>{r.chrf ?? '-'}</td>
                </>
              )}
              <td>
                {r.judge && r.judge.overall !== undefined ? (
                  <>
                    <div className="scorebar">overall: {r.judge.overall}/10</div>
                    {Object.entries(r.judge)
                      .filter(([k]) => k !== 'overall' && k !== 'explanation')
                      .map(([k, v]) => (
                        <div className="muted" key={k}>
                          {k}: {String(v)}
                        </div>
                      ))}
                    {r.judge.explanation && (
                      <div className="muted" style={{ marginTop: '0.3rem' }}>
                        {r.judge.explanation}
                      </div>
                    )}
                  </>
                ) : r.judge && r.judge.error ? (
                  <span className="err">judge error: {r.judge.error}</span>
                ) : (
                  <span className="muted">no judge selected</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
