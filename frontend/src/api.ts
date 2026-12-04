export type Creds = {
  openai_api_key: string
  openai_base_url: string
  anthropic_api_key: string
  openrouter_api_key: string
  bedrock_access_key: string
  bedrock_secret_key: string
  bedrock_session_token: string
  bedrock_region: string
}

export type ModelInfo = { id: string; provider: string; label: string }

export type JudgeScores = {
  overall?: number
  fluency?: number
  accuracy?: number
  nativeness?: number
  relevance?: number
  coherence?: number
  correctness?: number
  explanation?: string
  error?: string
}

export type ResultRow = {
  id: number
  run_id: number
  provider: string
  model: string
  output_text: string | null
  latency_s: number | null
  input_tokens: number | null
  output_tokens: number | null
  error: string | null
  bleu: number | null
  chrf: number | null
  judge: JudgeScores
  is_best: number
  model_size: string | null
  cost_usd: number | null
}

export type Run = {
  id: number
  created_at: string
  task_type: 'generation' | 'translation'
  source_text: string
  src_lang: string | null
  tgt_lang: string | null
  reference_text: string | null
  judge_provider: string | null
  judge_model: string | null
  results: ResultRow[]
}

export type RunSummary = Omit<Run, 'results'> & {
  result_count: number
  error_count: number
  avg_judge_overall: number | null
  preview_model: string | null
  preview_output: string | null
  models: { provider: string; model: string; error: boolean }[]
}

export type LeaderboardRow = {
  provider: string
  model: string
  runs: number
  errors: number
  wins: number
  avg_judge_overall: number | null
  avg_latency_s: number | null
  avg_bleu: number | null
  avg_chrf: number | null
}

export type RunRequest = {
  task_type: string
  source_text: string
  src_lang: string
  tgt_lang: string
  reference_text: string
  judge_provider: string
  judge_model: string
  models: string[]
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    ...init,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`${res.status} ${res.statusText}: ${text.slice(0, 400)}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  getCreds: () => request<{ creds: Creds; configured: string[] }>('/api/creds'),
  saveCreds: (creds: Creds) =>
    request<{ creds: Creds; configured: string[] }>('/api/creds', {
      method: 'POST',
      body: JSON.stringify(creds),
    }),
  getModels: () =>
    request<{ models: Record<string, ModelInfo[]>; errors: Record<string, string>; configured: string[] }>(
      '/api/models',
    ),
  runBenchmark: (payload: RunRequest) => request<Run>('/api/run', { method: 'POST', body: JSON.stringify(payload) }),
  getHistory: () => request<RunSummary[]>('/api/history'),
  getRun: (id: number) => request<Run>(`/api/history/${id}`),
  getLeaderboard: (taskType: string) =>
    request<LeaderboardRow[]>(`/api/leaderboard?task_type=${encodeURIComponent(taskType)}`),
  markBest: (resultId: number, isBest: boolean) =>
    request<{ ok: boolean }>(`/api/results/${resultId}/best`, {
      method: 'POST',
      body: JSON.stringify({ is_best: isBest }),
    }),
}

export const emptyCreds: Creds = {
  openai_api_key: '',
  openai_base_url: '',
  anthropic_api_key: '',
  openrouter_api_key: '',
  bedrock_access_key: '',
  bedrock_secret_key: '',
  bedrock_session_token: '',
  bedrock_region: '',
}
