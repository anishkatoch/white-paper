from __future__ import annotations

import asyncio
import json

import boto3

from .base import CompletionResult, ModelInfo, Provider, ProviderError

# Bedrock's own Converse API normalizes the request/response shape across vendors
# (Anthropic, Meta, Mistral, Amazon Nova, Cohere, ...), so we can use one code path
# for every text-generation model that supports it.


class BedrockProvider(Provider):
    name = "bedrock"

    def __init__(
        self,
        access_key: str,
        secret_key: str,
        region: str = "us-east-1",
        session_token: str | None = None,
    ):
        self.access_key = access_key
        self.secret_key = secret_key
        self.region = region
        self.session_token = session_token

    def _session_kwargs(self) -> dict:
        kw = {
            "aws_access_key_id": self.access_key,
            "aws_secret_access_key": self.secret_key,
            "region_name": self.region,
        }
        if self.session_token:
            kw["aws_session_token"] = self.session_token
        return kw

    def _list_models_sync(self) -> list[ModelInfo]:
        client = boto3.client("bedrock", **self._session_kwargs())
        resp = client.list_foundation_models(byOutputModality="TEXT")
        out = []
        for m in resp.get("modelSummaries", []):
            if "ON_DEMAND" not in m.get("inferenceTypesSupported", []):
                continue
            out.append(
                ModelInfo(
                    id=m["modelId"],
                    provider=self.name,
                    label=f"{m.get('providerName', '')} {m.get('modelName', m['modelId'])}".strip(),
                )
            )
        return sorted(out, key=lambda m: m.id)

    async def list_models(self) -> list[ModelInfo]:
        try:
            return await asyncio.to_thread(self._list_models_sync)
        except Exception as exc:  # noqa: BLE001
            raise ProviderError(f"Bedrock list_models failed: {exc}") from exc

    def _complete_sync(
        self, model: str, system: str, user: str, max_tokens: int, temperature: float
    ) -> dict:
        client = boto3.client("bedrock-runtime", **self._session_kwargs())
        resp = client.converse(
            modelId=model,
            system=[{"text": system}] if system else [],
            messages=[{"role": "user", "content": [{"text": user}]}],
            inferenceConfig={"maxTokens": max_tokens, "temperature": temperature},
        )
        return resp

    async def complete(
        self, model: str, system: str, user: str, max_tokens: int = 1024, temperature: float = 0.3
    ) -> CompletionResult:
        t0 = self._timed()
        try:
            resp = await asyncio.to_thread(self._complete_sync, model, system, user, max_tokens, temperature)
            latency = self._timed() - t0
            text = "".join(
                block.get("text", "") for block in resp["output"]["message"]["content"]
            )
            usage = resp.get("usage", {})
            return CompletionResult(
                provider=self.name,
                model=model,
                text=text,
                latency_s=latency,
                input_tokens=usage.get("inputTokens"),
                output_tokens=usage.get("outputTokens"),
                raw=json.loads(json.dumps(resp, default=str)),
            )
        except Exception as exc:  # noqa: BLE001
            return CompletionResult(provider=self.name, model=model, latency_s=self._timed() - t0, error=str(exc))
