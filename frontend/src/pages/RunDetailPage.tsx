import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api, type Run } from '../api'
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

  if (notFound) return <p className="err">Run not found.</p>
  if (!run) return <p className="muted">Loading&hellip;</p>

  return (
    <div>
      <h1>Run #{run.id}</h1>
      <p className="muted">
        {run.created_at} &mdash; task: {run.task_type}
      </p>
      <div className="card">
        <strong>Source:</strong>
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
    </div>
  )
}
