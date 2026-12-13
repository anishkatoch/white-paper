from __future__ import annotations

import asyncio
import dataclasses
import os
from pathlib import Path

from dotenv import dotenv_values
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from starlette.middleware.sessions import SessionMiddleware

from . import db
from .config import configured_providers, get_creds, save_creds
from .judge import judge_output
from .metrics import translation_metrics
from . import pricing
from .providers import ModelInfo, ProviderError, build_providers

# Loads .env into os.environ as *fallback* defaults -- session values saved from the
# frontend (see config.get_creds) always take priority over these on every request.
# Only non-empty .env values are applied, and they win over a stale key already set at
# the OS/shell level; a blank .env line never clobbers a real OS-level value.
for _key, _value in dotenv_values().items():
    if _value:
        os.environ[_key] = _value

BASE_DIR = Path(__file__).parent
FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"

DEFAULT_GENERATION_PROMPT = (
    "Write a short, vivid paragraph (4-6 sentences) describing a rainy evening in Tokyo."
)
DEFAULT_TRANSLATION_TEXT = (
    "The early bird catches the worm, but the second mouse gets the cheese. "
    "Still, patience is a virtue few can afford these days."
)
DEFAULT_SRC_LANG = "English"
DEFAULT_TGT_LANG = "French"

app = FastAPI(title="LLM Bench API")
app.add_middleware(
    SessionMiddleware,
    secret_key=os.environ.get("SESSION_SECRET", "dev-secret-change-me"),
    same_site="lax",
)


@app.on_event("startup")
async def _startup() -> None:
    await db.init_db()


# ------------------------------------------------------------------ schemas --

class CredsIn(BaseModel):
    openai_api_key: str = ""
    openai_base_url: str = ""
    anthropic_api_key: str = ""
    openrouter_api_key: str = ""
    bedrock_access_key: str = ""
    bedrock_secret_key: str = ""
    bedrock_session_token: str = ""
    bedrock_region: str = ""


class RunRequest(BaseModel):
    task_type: str = "generation"
    source_text: str = ""
    src_lang: str = ""
    tgt_lang: str = ""
    reference_text: str = ""
    judge_provider: str = ""
    judge_model: str = ""
    models: list[str] = []


class BestIn(BaseModel):
    is_best: bool


# ------------------------------------------------------------------- creds ---

@app.get("/api/creds")
async def api_get_creds(request: Request):
    creds = get_creds(request)
    return {"creds": creds, "configured": configured_providers(creds)}


@app.post("/api/creds")
async def api_save_creds(request: Request, body: CredsIn):
    save_creds(request, body.model_dump())
    creds = get_creds(request)
    return {"creds": creds, "configured": configured_providers(creds)}


# --------------------------------------------------------------- model list --

async def _fetch_all_models(creds: dict) -> tuple[dict[str, list[ModelInfo]], dict[str, str]]:
    providers = build_providers(creds)
    models: dict[str, list[ModelInfo]] = {}
    errors: dict[str, str] = {}

    async def _one(name, provider):
        try:
            models[name] = await provider.list_models()
        except ProviderError as exc:
            errors[name] = str(exc)
        except Exception as exc:  # noqa: BLE001
            errors[name] = str(exc)

    await asyncio.gather(*(_one(name, p) for name, p in providers.items()))
    return models, errors


@app.get("/api/models")
async def api_models(request: Request):
    creds = get_creds(request)
    models, errors = await _fetch_all_models(creds)
    models_json = {name: [dataclasses.asdict(m) for m in lst] for name, lst in models.items()}
    return {"models": models_json, "errors": errors, "configured": configured_providers(creds)}


# -------------------------------------------------------------------- run ---

@app.post("/api/run")
async def api_run(request: Request, body: RunRequest):
    creds = get_creds(request)
    providers = build_providers(creds)

    task_type = body.task_type
    source_text = body.source_text.strip()
    src_lang = body.src_lang.strip()
    tgt_lang = body.tgt_lang.strip()
    reference_text = body.reference_text.strip()
    judge_provider_name = body.judge_provider
    judge_model = body.judge_model
    selected = body.models

    # Prompt / source text is optional -- fall back to a built-in sample so you can
    # try the tool out immediately without having to compose your own test case.
    if not source_text:
        source_text = DEFAULT_TRANSLATION_TEXT if task_type == "translation" else DEFAULT_GENERATION_PROMPT
    if task_type == "translation":
        src_lang = src_lang or DEFAULT_SRC_LANG
        tgt_lang = tgt_lang or DEFAULT_TGT_LANG

    run_id = await db.create_run(
        task_type, source_text, src_lang, tgt_lang, reference_text, judge_provider_name, judge_model
    )

    judge_provider = providers.get(judge_provider_name)

    if task_type == "translation":
        system = (
            f"You are a professional human translator. Translate the user's text from "
            f"{src_lang or 'the source language'} into {tgt_lang or 'the target language'}. "
            f"Output ONLY the translation, with no notes, quotes, or explanations."
        )
    else:
        system = "You are a helpful, precise assistant. Respond directly and completely to the user's request."

    async def _run_one(spec: str):
        provider_name, model_id = spec.split(":", 1)
        provider = providers.get(provider_name)
        if provider is None:
            await db.add_result(run_id, provider_name, model_id, "", 0.0, None, None, "provider not configured", None, None, {})
            return
        # Generous budget: reasoning-style models (e.g. some gpt-5 variants, o-series)
        # spend part of this on hidden reasoning tokens before the visible answer.
        comp = await provider.complete(model=model_id, system=system, user=source_text, max_tokens=2000)

        # A 200 OK with empty text means the model spent its whole token budget on
        # hidden reasoning (common for gpt-5/o-series) and never got to a visible
        # answer. Flag it as a failure instead of silently recording a blank "success".
        error = comp.error
        if not error and not (comp.text or "").strip():
            error = (
                f"Model returned no visible output (used {comp.output_tokens or 0} output "
                "tokens, likely spent entirely on hidden reasoning before answering)"
            )

        bleu = chrf = None
        if task_type == "translation" and reference_text and not error:
            m = translation_metrics(comp.text, reference_text)
            bleu, chrf = m["bleu"], m["chrf"]

        judge_scores = {}
        if judge_provider and not error:
            judge_scores = await judge_output(
                judge_provider,
                judge_model,
                task_type,
                source_text,
                comp.text,
                src_lang=src_lang,
                tgt_lang=tgt_lang,
                reference=reference_text,
            )

        model_size, cost_usd = pricing.estimate_cost(model_id, comp.input_tokens, comp.output_tokens)

        await db.add_result(
            run_id, provider_name, model_id, comp.text, comp.latency_s,
            comp.input_tokens, comp.output_tokens, error, bleu, chrf, judge_scores,
            model_size, cost_usd,
        )

    await asyncio.gather(*(_run_one(spec) for spec in selected))

    run = await db.get_run(run_id)
    return run


@app.post("/api/results/{result_id}/best")
async def api_mark_best(result_id: int, body: BestIn):
    await db.set_best(result_id, body.is_best)
    return {"ok": True}


# ----------------------------------------------------------------- history --

@app.get("/api/history")
async def api_history():
    return await db.recent_runs(50)


@app.get("/api/history/{run_id}")
async def api_history_detail(run_id: int):
    run = await db.get_run(run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="run not found")
    return run


# -------------------------------------------------------------- leaderboard --

@app.get("/api/leaderboard")
async def api_leaderboard(task_type: str = "generation"):
    return await db.leaderboard(task_type)


# -------------------------------------------------------- serve React build --
# In production (Docker), the frontend is built to frontend/dist and served
# directly by this same FastAPI app -- no separate server, no CORS needed. In
# local dev, run `npm run dev` in frontend/ instead (it proxies /api to this
# server) and this block is simply skipped because dist/ doesn't exist yet.

if FRONTEND_DIST.is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{full_path:path}")
    async def spa_catch_all(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404)
        return FileResponse(FRONTEND_DIST / "index.html")
