import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type RunSummary } from '../api'
import { downloadText, safeFilenamePart } from '../download'
import { ChevronDownIcon, DownloadIcon, HistoryIcon, SearchIcon } from '../components/Icons'

type TaskFilter = 'all' | 'generation' | 'translation'

export function HistoryPage() {
  const [runs, setRuns] = useState<RunSummary[] | null>(null)
  const [taskFilter, setTaskFilter] = useState<TaskFilter>('all')
  const [providerFilter, setProviderFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [expandedPreview, setExpandedPreview] = useState<Record<number, boolean>>({})
  const [expandedPrompt, setExpandedPrompt] = useState<Record<number, boolean>>({})

  useEffect(() => {
    api.getHistory().then(setRuns)
  }, [])

  const providers = useMemo(() => {
    const set = new Set<string>()
    for (const run of runs ?? []) {
      for (const m of run.models) set.add(m.provider)
    }
    return Array.from(set).sort()
  }, [runs])

  const filtered = useMemo(() => {
    if (!runs) return null
    const q = search.trim().toLowerCase()
    return runs.filter((run) => {
      if (taskFilter !== 'all' && run.task_type !== taskFilter) return false
      if (providerFilter !== 'all' && !run.models.some((m) => m.provider === providerFilter)) return false
      if (q) {
        const haystack = [
          run.source_text,
          run.preview_output ?? '',
          run.preview_model ?? '',
          run.judge_model ?? '',
          ...run.models.map((m) => `${m.provider} ${m.model}`),
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [runs, taskFilter, providerFilter, search])

  const togglePreview = (id: number) => setExpandedPreview((e) => ({ ...e, [id]: !e[id] }))
  const togglePrompt = (id: number) => setExpandedPrompt((e) => ({ ...e, [id]: !e[id] }))

  const downloadPreview = (run: RunSummary) => {
    if (!run.preview_output) return
    downloadText(
      `run${run.id}_${safeFilenamePart(run.preview_model ?? 'preview')}.txt`,
      run.preview_output,
    )
  }

  const hasActiveFilters = taskFilter !== 'all' || providerFilter !== 'all' || search.trim() !== ''
  const clearFilters = () => {
    setTaskFilter('all')
    setProviderFilter('all')
    setSearch('')
  }

  return (
    <div>
      <div className="page-head">
        <h1>History</h1>
        <p className="muted">
          "Avg judge" is the LLM-judge's overall 1-10 score (relevance/correctness for generation,
          accuracy/nativeness for translation) &mdash; a quick read on whether the model actually
          followed the prompt. "Preview" shows one real output from that run &mdash; click "Show full"
          to read all of it, or open a run for the full side-by-side table with every model's output.
        </p>
      </div>

      <div className="filterbar">
        <div className="segmented" role="radiogroup" aria-label="Filter by task type">
          <button type="button" className={taskFilter === 'all' ? 'active' : ''} onClick={() => setTaskFilter('all')}>
            All
          </button>
          <button
            type="button"
            className={taskFilter === 'generation' ? 'active' : ''}
            onClick={() => setTaskFilter('generation')}
          >
            Generation
          </button>
          <button
            type="button"
            className={taskFilter === 'translation' ? 'active' : ''}
            onClick={() => setTaskFilter('translation')}
          >
            Translation
          </button>
        </div>

        <div className="select-wrap" style={{ width: 'auto', minWidth: 160 }}>
          <select value={providerFilter} onChange={(e) => setProviderFilter(e.target.value)}>
            <option value="all">All providers</option>
            {providers.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <ChevronDownIcon size={16} />
        </div>

        <div className="search-wrap" style={{ flex: '1 1 220px' }}>
          <SearchIcon size={15} />
          <input
            type="text"
            className="modelfilter"
            placeholder="Search prompt, output, or model…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {hasActiveFilters && (
          <button type="button" className="linklike" style={{ marginTop: 0 }} onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {runs && (
        <p className="muted" style={{ marginTop: '-0.5rem', marginBottom: 'var(--space-3)' }}>
          Showing {filtered?.length ?? 0} of {runs.length} runs
        </p>
      )}

      <div className="table-wrap">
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
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i} className="skeleton-row">
                  {Array.from({ length: 8 }).map((_, j) => (
                    <td key={j}>
                      <div className="skeleton skeleton-line" style={{ width: j === 3 || j === 7 ? '90%' : '60%' }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : filtered && filtered.length === 0 ? (
              <tr>
                <td colSpan={8}>
                  <div className="empty-state">
                    <HistoryIcon size={30} />
                    <h3>{runs.length === 0 ? 'No runs yet' : 'No runs match these filters'}</h3>
                    <p>
                      {runs.length === 0
                        ? 'Head to Run and benchmark a few models — results will show up here.'
                        : 'Try clearing or changing the filters above.'}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filtered?.map((run) => {
                const isPreviewExpanded = !!expandedPreview[run.id]
                const isPreviewLong = (run.preview_output?.length ?? 0) > 280
                const isPromptExpanded = !!expandedPrompt[run.id]
                const isPromptLong = run.source_text.length > 220
                return (
                  <tr key={run.id}>
                    <td>
                      <Link to={`/history/${run.id}`}>#{run.id}</Link>
                    </td>
                    <td className="muted">{run.created_at}</td>
                    <td>{run.task_type}</td>
                    <td className="outputcell" style={{ maxWidth: 280 }}>
                      <div className={isPromptExpanded || !isPromptLong ? undefined : 'clamp-text'}>{run.source_text}</div>
                      {isPromptLong && (
                        <button
                          type="button"
                          className="linklike"
                          style={{ marginTop: '0.35rem' }}
                          onClick={() => togglePrompt(run.id)}
                        >
                          {isPromptExpanded ? 'Show less' : 'Show full'}
                        </button>
                      )}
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
                    <td className="outputcell" style={{ maxWidth: 320 }}>
                      {run.preview_output ? (
                        <>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                            <span className="pill">{run.preview_model}</span>
                            <button
                              type="button"
                              className="iconbtn"
                              style={{ width: 24, height: 24, flexShrink: 0 }}
                              title="Download this output"
                              onClick={() => downloadPreview(run)}
                            >
                              <DownloadIcon size={13} />
                            </button>
                          </div>
                          <div className={isPreviewExpanded || !isPreviewLong ? undefined : 'clamp-text'}>{run.preview_output}</div>
                          {isPreviewLong && (
                            <button
                              type="button"
                              className="linklike"
                              style={{ marginTop: '0.35rem' }}
                              onClick={() => togglePreview(run.id)}
                            >
                              {isPreviewExpanded ? 'Show less' : 'Show full'}
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="muted">no successful output</span>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
