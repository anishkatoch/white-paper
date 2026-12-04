from __future__ import annotations

import os

from starlette.requests import Request

# Keys the settings form can set. Stored only in the signed session cookie for the
# current browser session -- never written to disk -- unless an env var of the same
# name is already set, in which case that acts as a server-wide default/fallback.
CRED_FIELDS = [
    "openai_api_key",
    "openai_base_url",
    "anthropic_api_key",
    "openrouter_api_key",
    "bedrock_access_key",
    "bedrock_secret_key",
    "bedrock_session_token",
    "bedrock_region",
    "judge_provider",
    "judge_model",
]

_ENV_FALLBACK = {
    "openai_api_key": "OPENAI_API_KEY",
    "anthropic_api_key": "ANTHROPIC_API_KEY",
    "openrouter_api_key": "OPENROUTER_API_KEY",
    "bedrock_access_key": "AWS_ACCESS_KEY_ID",
    "bedrock_secret_key": "AWS_SECRET_ACCESS_KEY",
    "bedrock_session_token": "AWS_SESSION_TOKEN",
    "bedrock_region": "AWS_REGION",
}


def get_creds(request: Request) -> dict:
    session_creds = request.session.get("creds", {})
    merged = {}
    for field in CRED_FIELDS:
        val = session_creds.get(field)
        if not val:
            env_name = _ENV_FALLBACK.get(field)
            val = os.environ.get(env_name, "") if env_name else ""
        merged[field] = val
    return merged


def save_creds(request: Request, form: dict) -> None:
    existing = request.session.get("creds", {})
    for field in CRED_FIELDS:
        if field in form:
            existing[field] = form[field].strip()
    request.session["creds"] = existing


def configured_providers(creds: dict) -> list[str]:
    names = []
    if creds.get("openai_api_key"):
        names.append("openai")
    if creds.get("anthropic_api_key"):
        names.append("anthropic")
    if creds.get("openrouter_api_key"):
        names.append("openrouter")
    if creds.get("bedrock_access_key") and creds.get("bedrock_secret_key"):
        names.append("bedrock")
    return names
