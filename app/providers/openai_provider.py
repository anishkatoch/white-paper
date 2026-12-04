from __future__ import annotations

import httpx

from .base import CompletionResult, ModelInfo, Provider, ProviderError

# Chat-capable OpenAI model families worth showing. The /v1/models endpoint also
# returns embeddings, tts, whisper, moderation, etc. which we filter out.
_CHAT_PREFIXES = ("gpt-", "o1", "o3", "o4", "chatgpt-")
_EXCLUDE_SUBSTR = ("audio", "realtime", "embedding", "whisper", "tts", "moderation", "image", "search")


class OpenAIProvider(Provider):
    name = "openai"

    def __init__(self, api_key: str, base_url: str = "https://api.openai.com/v1"):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")

    def _headers(self) -> dict:
        return {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}

    async def list_models(self) -> list[ModelInfo]:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.get(f"{self.base_url}/models", headers=self._headers())
        if resp.status_code != 200:
            raise ProviderError(f"OpenAI list_models failed: {resp.status_code} {resp.text[:300]}")
        data = resp.json().get("data", [])
        out = []
        for m in data:
            mid = m.get("id", "")
            if not mid.startswith(_CHAT_PREFIXES):
                continue
            if any(x in mid for x in _EXCLUDE_SUBSTR):
                continue
            out.append(ModelInfo(id=mid, provider=self.name))
        return sorted(out, key=lambda m: m.id)

    async def complete(
        self, model: str, system: str, user: str, max_tokens: int = 1024, temperature: float = 0.3
    ) -> CompletionResult:
        t0 = self._timed()
        payload = {
            "model": model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "max_completion_tokens": max_tokens,
        }
        if not model.startswith(("o1", "o3", "o4")):
            payload["temperature"] = temperature
        try:
            async with httpx.AsyncClient(timeout=120) as client:
                resp = await client.post(
                    f"{self.base_url}/chat/completions", headers=self._headers(), json=payload
                )
                # Some models (e.g. certain gpt-5 reasoning variants) reject any
                # non-default temperature. Retry once without it rather than failing.
                if resp.status_code == 400 and "temperature" in resp.text and "temperature" in payload:
                    payload.pop("temperature")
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
