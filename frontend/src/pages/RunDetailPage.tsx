import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, type Run } from '../api'
import { ArrowLeftIcon, SpinnerIcon } from '../components/Icons'
import { ResultsTable } from '../components/ResultsTable'

export function RunDetailPage() {
  const { runId } = useParams()
  const [run, setRun] = useState<Run | null>(null)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    setRun(null)
    setNotFound(false)
    api
      .getRun(Number(runId))
      .then(setRun)
      .catch(() => setNotFound(true))
  }, [runId])

  return (
    <div>
      <Link to="/history" className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', textDecoration: 'none', fontSize: '0.85rem', marginBottom: 'var(--space-3)' }}>
        <ArrowLeftIcon size={15} />
        Back to history
      </Link>

      {notFound ? (
        <p className="err">Run not found.</p>
      ) : !run ? (
        <p className="muted">
          <SpinnerIcon size={14} /> Loading&hellip;
        </p>
      ) : (
        <>
          <h1>Run #{run.id}</h1>
          <p className="muted">
            {run.created_at} &mdash; task: {run.task_type}
          </p>
          <div className="card">
            <strong>Prompt / source:</strong>
            <p style={{ whiteSpace: 'pre-wrap' }}>{run.source_text}</p>
            {run.task_type === 'translation' && (
              <>
                <p className="muted">
                  {run.src_lang} &rarr; {run.tgt_lang}
                </p>
                {run.reference_text && (
                  <p>
                    <strong>Reference:</strong> {run.reference_text}
                  </p>
                )}
              </>
            )}
          </div>
          <ResultsTable key={run.id} run={run} />
        </>
      )}
    </div>
  )
}
