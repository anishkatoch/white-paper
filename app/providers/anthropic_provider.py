from __future__ import annotations

import httpx

from .base import CompletionResult, ModelInfo, Provider, ProviderError

_FALLBACK_MODELS = [
    "claude-opus-4-5-20251101",
    "claude-sonnet-4-5-20250929",
    "claude-haiku-4-5-20251001",
    "claude-3-7-sonnet-20250219",
    "claude-3-5-haiku-20241022",
]


class AnthropicProvider(Provider):
    name = "anthropic"
    base_url = "https://api.anthropic.com/v1"
    anthropic_version = "2023-06-01"

    def __init__(self, api_key: str):
        self.api_key = api_key

    def _headers(self) -> dict:
        return {
            "x-api-key": self.api_key,
            "anthropic-version": self.anthropic_version,
            "content-type": "application/json",
        }

    async def list_models(self) -> list[ModelInfo]:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.get(f"{self.base_url}/models", headers=self._headers())
        if resp.status_code == 200:
            data = resp.json().get("data", [])
            if data:
                return sorted(
                    (ModelInfo(id=m["id"], provider=self.name, label=m.get("display_name", m["id"])) for m in data),
                    key=lambda m: m.id,
                    reverse=True,
                )
        if resp.status_code == 401:
            raise ProviderError(f"Anthropic auth failed: {resp.text[:300]}")
        # Older accounts / API versions without /models: fall back to a known-good list.
        return [ModelInfo(id=m, provider=self.name) for m in _FALLBACK_MODELS]

    async def complete(
        self, model: str, system: str, user: str, max_tokens: int = 1024, temperature: float = 0.3
    ) -> CompletionResult:
        t0 = self._timed()
        payload = {
            "model": model,
            "system": system,
            "messages": [{"role": "user", "content": user}],
            "max_tokens": max_tokens,
            "temperature": temperature,
        }
        try:
            async with httpx.AsyncClient(timeout=120) as client:
                resp = await client.post(
                    f"{self.base_url}/messages", headers=self._headers(), json=payload
                )
            latency = self._timed() - t0
            if resp.status_code != 200:
                return CompletionResult(
                    provider=self.name, model=model, latency_s=latency, error=resp.text[:500]
                )
            data = resp.json()
            text = "".join(block.get("text", "") for block in data.get("content", []))
            usage = data.get("usage", {})
            return CompletionResult(
                provider=self.name,
                model=model,
                text=text,
                latency_s=latency,
                input_tokens=usage.get("input_tokens"),
                output_tokens=usage.get("output_tokens"),
                raw=data,
            )
        except Exception as exc:  # noqa: BLE001
            return CompletionResult(provider=self.name, model=model, latency_s=self._timed() - t0, error=str(exc))
