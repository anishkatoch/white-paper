import { useEffect, useState } from 'react'
import { api, emptyCreds, type Creds, type ModelInfo, type Run } from '../api'
import { ApiKeysPanel } from '../components/ApiKeysPanel'
import { AlertIcon, ChevronDownIcon, PlayIcon, SpinnerIcon } from '../components/Icons'
import { ModelPicker } from '../components/ModelPicker'
import { ResultsTable } from '../components/ResultsTable'

export function RunPage() {
  const [credsLoaded, setCredsLoaded] = useState(false)
  const [creds, setCreds] = useState<Creds>(emptyCreds)
  const [configured, setConfigured] = useState<string[]>([])
  const [models, setModels] = useState<Record<string, ModelInfo[]>>({})
  const [modelErrors, setModelErrors] = useState<Record<string, string>>({})
  const [loadingModels, setLoadingModels] = useState(true)

  const [taskType, setTaskType] = useState<'generation' | 'translation'>('generation')
  const [sourceText, setSourceText] = useState('')
  const [srcLang, setSrcLang] = useState('')
  const [tgtLang, setTgtLang] = useState('')
  const [referenceText, setReferenceText] = useState('')
  const [selectedModels, setSelectedModels] = useState<Set<string>>(new Set())
  const [judgeSpec, setJudgeSpec] = useState('')

  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<Run | null>(null)
  const [runError, setRunError] = useState<string | null>(null)

  const refreshModels = async () => {
    setLoadingModels(true)
    try {
      const data = await api.getModels()
      setModels(data.models)
      setModelErrors(data.errors)
      setConfigured(data.configured)
    } finally {
      setLoadingModels(false)
    }
  }

  useEffect(() => {
    ;(async () => {
      const data = await api.getCreds()
      setCreds(data.creds)
      setConfigured(data.configured)
      setCredsLoaded(true)
      await refreshModels()
    })()
  }, [])

  const saveCreds = async (next: Creds) => {
    const data = await api.saveCreds(next)
    setCreds(data.creds)
    setConfigured(data.configured)
    await refreshModels()
  }

  const allModels: ModelInfo[] = Object.values(models).flat()
  const judgeOptions = allModels.map((m) => ({ spec: `${m.provider}::${m.id}`, label: `${m.provider}: ${m.label}` }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setRunning(true)
    setRunError(null)
    try {
      const [judge_provider, judge_model] = judgeSpec ? judgeSpec.split('::') : ['', '']
      const run = await api.runBenchmark({
        task_type: taskType,
        source_text: sourceText,
        src_lang: srcLang,
        tgt_lang: tgtLang,
        reference_text: referenceText,
        judge_provider,
        judge_model,
        models: Array.from(selectedModels),
      })
      setResult(run)
    } catch (err) {
      setRunError((err as Error).message)
    } finally {
      setRunning(false)
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Run a benchmark</h1>
        <p className="muted">
          Pick a task, choose which models to test, run them side by side, and optionally have an
          LLM judge score the outputs.
        </p>
      </div>

      {credsLoaded && (
        <ApiKeysPanel creds={creds} configured={configured} onSave={saveCreds} defaultOpen={configured.length === 0} />
      )}

      <form className="card" onSubmit={submit}>
        <label>Task</label>
        <div className="segmented" role="radiogroup" aria-label="Task type">
          <button
            type="button"
            role="radio"
            aria-checked={taskType === 'generation'}
            className={taskType === 'generation' ? 'active' : ''}
            onClick={() => setTaskType('generation')}
          >
            Generation
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={taskType === 'translation'}
            className={taskType === 'translation' ? 'active' : ''}
            onClick={() => setTaskType('translation')}
          >
            Translation
          </button>
        </div>

        <label htmlFor="source_text">Prompt / source text (optional &mdash; leave blank to use a built-in sample)</label>
        <textarea
          id="source_text"
          value={sourceText}
          onChange={(e) => setSourceText(e.target.value)}
          placeholder="For generation: your prompt. For translation: the text to translate. Leave empty to run with a default sample prompt/text."
        />

        {taskType === 'translation' && (
          <div>
            <div className="grid2">
              <div>
                <label htmlFor="src_lang">Source language</label>
                <input
                  type="text"
                  id="src_lang"
                  value={srcLang}
                  onChange={(e) => setSrcLang(e.target.value)}
                  placeholder="English"
                />
              </div>
              <div>
                <label htmlFor="tgt_lang">Target language</label>
                <input
                  type="text"
                  id="tgt_lang"
                  value={tgtLang}
                  onChange={(e) => setTgtLang(e.target.value)}
                  placeholder="French"
                />
              </div>
            </div>
            <label htmlFor="reference_text">Human reference translation (optional, enables BLEU/chrF)</label>
            <textarea
              id="reference_text"
              value={referenceText}
              onChange={(e) => setReferenceText(e.target.value)}
              placeholder="If you have a known-good translation, paste it here."
            />
          </div>
        )}

        {loadingModels ? (
          <p className="muted">
            <SpinnerIcon size={14} /> Loading models&hellip;
          </p>
        ) : (
          <ModelPicker models={models} errors={modelErrors} selected={selectedModels} onChange={setSelectedModels} />
        )}

        <label htmlFor="judge_select">Judge model (scores every output with an LLM-as-judge rubric)</label>
        <div className="select-wrap">
          <select id="judge_select" value={judgeSpec} onChange={(e) => setJudgeSpec(e.target.value)}>
            <option value="">-- choose a judge model --</option>
            {judgeOptions.map((o) => (
              <option key={o.spec} value={o.spec}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDownIcon size={16} />
        </div>

        {runError && (
          <p className="err">
            <AlertIcon size={15} />
            {runError}
          </p>
        )}
        <button type="submit" disabled={running || selectedModels.size === 0}>
          {running ? <SpinnerIcon size={15} /> : <PlayIcon size={15} />}
          {running ? 'Running…' : 'Run benchmark'}
        </button>
      </form>

      {result ? (
        <ResultsTable key={result.id} run={result} />
      ) : (
        <div className="card empty-state">
          <PlayIcon size={32} />
          <h3>Your results will appear here</h3>
          <p>Pick at least one model above and run a benchmark to see outputs, latency, and judge scores side by side.</p>
        </div>
      )}
    </div>
  )
}
