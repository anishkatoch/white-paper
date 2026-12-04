from __future__ import annotations

import httpx

from .base import CompletionResult, ModelInfo, Provider, ProviderError


class OpenRouterProvider(Provider):
    """OpenRouter exposes an OpenAI-compatible /chat/completions API fronting many vendors."""

    name = "openrouter"
    base_url = "https://openrouter.ai/api/v1"

    def __init__(self, api_key: str):
        self.api_key = api_key

    def _headers(self) -> dict:
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost",
            "X-Title": "llm-bench",
        }

    async def list_models(self) -> list[ModelInfo]:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.get(f"{self.base_url}/models", headers=self._headers())
        if resp.status_code != 200:
            raise ProviderError(f"OpenRouter list_models failed: {resp.status_code} {resp.text[:300]}")
        data = resp.json().get("data", [])
        return sorted(
            (ModelInfo(id=m["id"], provider=self.name, label=m.get("name", m["id"])) for m in data),
            key=lambda m: m.id,
        )

    async def complete(
        self, model: str, system: str, user: str, max_tokens: int = 1024, temperature: float = 0.3
    ) -> CompletionResult:
        t0 = self._timed()
        payload = {
            "model": model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "max_tokens": max_tokens,
            "temperature": temperature,
        }
        try:
            async with httpx.AsyncClient(timeout=180) as client:
                resp = await client.post(
                    f"{self.base_url}/chat/completions", headers=self._headers(), json=payload
                )
            latency = self._timed() - t0
            if resp.status_code != 200:
                return CompletionResult(
                    provider=self.name, model=model, latency_s=latency, error=resp.text[:500]
                )
            data = resp.json()
            text = data["choices"][0]["message"]["content"] or ""
            usage = data.get("usage", {})
            return CompletionResult(
                provider=self.name,
                model=model,
                text=text,
                latency_s=latency,
                input_tokens=usage.get("prompt_tokens"),
                output_tokens=usage.get("completion_tokens"),
                raw=data,
            )
        except Exception as exc:  # noqa: BLE001
            return CompletionResult(provider=self.name, model=model, latency_s=self._timed() - t0, error=str(exc))
