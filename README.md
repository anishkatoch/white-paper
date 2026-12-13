# LLM Bench

Benchmark OpenAI, Anthropic (Claude), AWS Bedrock, and OpenRouter models against each other on
two tasks — **free-form generation** and **translation** — and find out which model is actually
best at each, backed by an LLM-as-judge rubric plus BLEU/chrF automatic metrics for translation.

## Features

- **Dynamic credentials, no hardcoding.** Paste any combination of an OpenAI key, Anthropic key,
  OpenRouter key, and/or AWS Bedrock credentials into the Settings page. Keys live only in your
  signed browser session (never written to disk). Env vars (`.env`) act as an optional
  server-wide fallback if you're the only user.
- **Live model discovery.** On every visit to the benchmark page, each configured provider's
  `/models` (or Bedrock's `list_foundation_models`) endpoint is queried live, so new models show
  up automatically — no hardcoded model list to maintain.
- **Side-by-side runs.** Pick any mix of models across providers, run the same prompt/translation
  against all of them concurrently, and see outputs, latency, and token usage in one table.
- **Quality judging:**
  - *LLM-as-judge*: pick any configured model as judge; it scores every output 1-10 on
    fluency/accuracy/**nativeness** (translation) or relevance/coherence/correctness
    (generation), with a short explanation — this is what answers "is this translation
    native-sounding, and is this generation actually good?"
  - *Automatic metrics*: if you supply a human reference translation, BLEU and chrF are computed
    for free (no GPU/model download required).
- **History + leaderboard.** Every run is saved to SQLite; the leaderboard pages aggregate
  average judge score / BLEU / chrF / latency / wins per model across every run you've ever done,
  so you can see which model wins generation and which wins translation over time.
- **Mark the best output.** Next to every model's output in the results table is a star button —
  click it to flag that specific generation/translation as the best one for that run. Starred
  outputs count as "wins" on the leaderboard.
- **Per-model cost tracking.** `app/pricing.py` maps each model id to its official published
  $/1M-token input/output rate (OpenAI, Anthropic, Bedrock Llama/Nova, Mistral, Gemini,
  DeepSeek) and multiplies by the actual token usage from that response, so the Cost column is
  the real cost of that specific call, not an estimate. A model id with no table entry shows `-`
  instead of a guessed price.
- **History filters + full-text view.** Filter past runs by task type, provider, or free-text
  search across prompt/output/model. Long prompts and outputs are clamped with a "Show full"
  toggle instead of being silently cut off.
- **Download outputs.** Download any single model's output, or every successful output in a run
  bundled into one `.txt` file, from the results table.
- **Reasoning-model safety net.** Some models (OpenAI's `gpt-5`/`gpt-6` reasoning families) can
  spend their entire token budget on hidden reasoning and return an empty visible answer. Both
  the main run path (`app/main.py`) and the judge path (`app/judge.py`) detect this and record it
  as a real error instead of silently saving a blank "success" that would otherwise pollute
  leaderboard averages.

## Architecture

- **Backend**: FastAPI, a pure JSON API under `/api/*` (`app/`). Provider adapters for OpenAI,
  Anthropic, Bedrock and OpenRouter; LLM-as-judge rubric scoring; BLEU/chrF; SQLite history.
  API keys live only in a signed session cookie (never written to disk) with `.env` as an
  optional server-wide fallback.
- **Frontend**: React + TypeScript (Vite) single-page app (`frontend/`).

## Running locally (dev)

Two processes, in two terminals:

```bash
# 1. backend (JSON API) on :8000
uv sync
uv run uvicorn app.main:app --reload

# 2. frontend (Vite dev server) on :5173 -- proxies /api to :8000, no CORS needed
cd frontend
npm install
npm run dev
```

Open http://127.0.0.1:5173. Go to **Run**, open **API keys**, paste in whichever provider
key(s) you have, then pick models and run.

## Running with Docker (single container, production build)

```bash
cp .env.example .env   # optional — only needed for server-wide fallback keys
docker compose up --build
```

The Dockerfile builds the React app in a Node stage, then copies the compiled `frontend/dist`
into the Python/uv image; FastAPI serves both the built frontend and the `/api/*` JSON API from
one process on one port. Open http://127.0.0.1:8000. Results persist in a named Docker volume
(`llm-bench-data`) backed by SQLite.

## Notes on Bedrock

Bedrock uses the `converse` API, which normalizes the request/response shape across vendors
(Anthropic, Meta Llama, Amazon Nova, Mistral, Cohere, ...) hosted on Bedrock, so one code path
covers all of them. You'll need an IAM access key/secret (and optionally a session token for
temporary/STS credentials) with `bedrock:ListFoundationModels` and `bedrock:InvokeModel`/
`Converse` permissions, plus the AWS region your models are enabled in.

## Notes on OpenRouter

OpenRouter is OpenAI-API-compatible and fronts models from many vendors under ids like
`openai/gpt-4o` or `anthropic/claude-sonnet-4.5`. A single OpenRouter key is often the fastest way
to compare models across vendors without signing up for each one individually.

## Data backups and the white paper report

`data/` (the live SQLite DB) is gitignored since it's runtime state, not source. `backups/`
holds point-in-time JSON exports of past runs (one file per run, named `run_<id>_<task>.json`,
same shape as the `/api/history/{id}` response) so earlier benchmark results survive even if the
local database is reset or recreated.

`reports/OpenAI_Model_Evaluation_Report.pdf` is a write-up produced from several of those runs
(English generation plus Hindi/Polish/Punjabi translation) comparing OpenAI model quality,
latency, and published per-token pricing — the actual "white paper" this project is named for.
It's a first-pass comparison from a small prompt set, not a production benchmark; see its own
"Important interpretation notes" section for caveats before relying on its rankings.

## What this project is, and what's been done

This app exists to answer one question with evidence instead of guesswork: *which LLM is
actually best for a given task, at what cost?* It runs the same prompt against many models
side by side, scores each output with an LLM judge, and tracks real per-token cost — so the
answer is a number, not a guess.

Work done so far on top of the original app: fixed the dev proxy and credential setup, redid
the whole frontend (theme, responsive layout, history filters, full-text view, output
downloads), built accurate per-model cost tracking from OpenAI's published rates (the original
table only covered 8 of 30+ current OpenAI models), and fixed a silent-failure bug where
reasoning models (`gpt-5`/`gpt-6` families) could burn their entire token budget on hidden
reasoning and get recorded as a blank "success" — now caught as a real error in both the run
path and the judge path. Then ran real benchmarks: 30 OpenAI models on an English generation
prompt (run #13), and the same generated content translated into Polish, Hindi, and Punjabi
across 24 of those models (runs #14–16), each scored by `gpt-4.1` as judge.

## Benchmark results: best and worst model

From run #13 (generation, 30 models) and runs #14–16 (translation into Polish/Hindi/Punjabi,
24 models), judged by `gpt-4.1` on a 1–10 scale.

**Generation (English)**
- **Best:** 7-way tie at 9/10 — `gpt-6-astra`, `gpt-4.1`, `o3`, `gpt-5.1`, `gpt-4o`,
  `gpt-5.6-terra`, `gpt-5.6-sol`
- **Worst that still produced output:** `gpt-4o-mini` at 7/10
- **Worst overall (reliability):** `gpt-5`, `gpt-5-mini`, and `gpt-5-nano` all failed outright —
  spent their whole token budget on hidden reasoning and returned nothing. Six more
  (`gpt-5-pro`, `gpt-5.2-pro`, `gpt-5.4-pro`, `gpt-5.5-pro`, `gpt-5.3-codex`, `o3-pro`) aren't
  reachable through the chat-completions endpoint at all and failed before generating anything.

**Translation (Polish, Hindi, Punjabi)**
- **Best:** `gpt-6-astra` at a perfect **10/10** average — the only model to score flawlessly
  across all three languages
- **Worst that still produced output:** `gpt-4.1-mini` at 7.67/10
- **Worst overall (reliability):** `gpt-5-nano` failed all three translation attempts (0%
  success rate) — the same hidden-reasoning token exhaustion as in generation

**Overall:** `gpt-6-astra` is the standout — tied for best in generation and the clear, undisputed
best in translation. `gpt-5-nano` is the overall worst — it never once produced a visible answer
in any test, in either task. These results come from one prompt per task/language; see the
report in `reports/` for caveats before treating them as a general ranking.
