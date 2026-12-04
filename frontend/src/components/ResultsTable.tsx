import { useState } from 'react'
import { api, type Run } from '../api'
import { downloadText, safeFilenamePart } from '../download'
import { AlertIcon, DownloadIcon } from './Icons'

type Props = { run: Run }

export function ResultsTable({ run }: Props) {
  const [best, setBest] = useState<Record<number, boolean>>(
    Object.fromEntries(run.results.map((r) => [r.id, !!r.is_best])),
  )
  const [busy, setBusy] = useState<number | null>(null)

  const downloadOne = (provider: string, model: string, text: string) => {
    downloadText(`run${run.id}_${safeFilenamePart(provider)}_${safeFilenamePart(model)}.txt`, text)
  }

  const downloadAll = () => {
    const usable = run.results.filter((r) => !r.error && r.output_text)
    if (usable.length === 0) {
      alert('No successful outputs to download yet.')
      return
    }
    const sections = usable.map(
      (r) =>
        `===== ${r.provider} / ${r.model} =====\n` +
        `latency: ${r.latency_s != null ? r.latency_s.toFixed(2) + 's' : '-'}` +
        (r.bleu != null ? `  bleu: ${r.bleu}` : '') +
        (r.chrf != null ? `  chrf: ${r.chrf}` : '') +
        (r.judge?.overall !== undefined ? `  judge overall: ${r.judge.overall}/10` : '') +
        `\n\n${r.output_text}\n`,
    )
    downloadText(`run${run.id}_all_outputs.txt`, sections.join('\n'))
  }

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

  const formatCost = (cost: number | null) => {
    if (cost == null) return '-'
    return '$' + cost.toFixed(cost < 0.01 ? 6 : 4)
  }

  const formatSize = (size: string | null) => (size ? size[0].toUpperCase() + size.slice(1) : '-')

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div>
          <h2>
            Results &mdash; run #{run.id} ({run.task_type})
          </h2>
          <p className="muted">
            Judge: {run.judge_provider || 'none'} / {run.judge_model || '-'}
          </p>
        </div>
        <button type="button" className="secondary" style={{ marginTop: 0 }} onClick={downloadAll}>
          <DownloadIcon size={15} />
          Download all outputs
        </button>
      </div>

      <div className="table-wrap">
        <table className="responsive-table">
          <thead>
            <tr>
              <th>Best</th>
              <th>Model</th>
              <th>Size</th>
              <th>Output</th>
              <th>Characters</th>
              <th>Latency</th>
              <th>Tokens (in/out)</th>
              <th>Cost</th>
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
                <td data-label="Best">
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
                <td data-label="Model">
                  <span className="pill">{r.provider}</span>
                  <br />
                  {r.model}
                </td>
                <td data-label="Size">{formatSize(r.model_size)}</td>
                <td className="outputcell" data-label="Output">
                  {r.error ? (
                    <span className="err">
                      <AlertIcon size={14} />
                      {r.error}
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="iconbtn"
                        style={{ float: 'right', width: 26, height: 26, marginLeft: '0.4rem' }}
                        title="Download this output"
                        onClick={() => downloadOne(r.provider, r.model, r.output_text ?? '')}
                        disabled={!r.output_text}
                      >
                        <DownloadIcon size={14} />
                      </button>
                      {r.output_text}
                    </>
                  )}
                </td>
                <td data-label="Characters">{r.output_text ? r.output_text.length : '-'}</td>
                <td data-label="Latency">{r.latency_s != null ? r.latency_s.toFixed(2) + 's' : '-'}</td>
                <td data-label="Tokens (in/out)">
                  {r.input_tokens ?? '-'} / {r.output_tokens ?? '-'}
                </td>
                <td data-label="Cost">{formatCost(r.cost_usd)}</td>
                {isTranslation && (
                  <>
                    <td data-label="BLEU">{r.bleu ?? '-'}</td>
                    <td data-label="chrF">{r.chrf ?? '-'}</td>
                  </>
                )}
                <td data-label="Judge scores">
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
                    <span className="err">
                      <AlertIcon size={14} />
                      judge error: {r.judge.error}
                    </span>
                  ) : (
                    <span className="muted">no judge selected</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
