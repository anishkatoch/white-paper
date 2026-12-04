from __future__ import annotations

from .anthropic_provider import AnthropicProvider
from .base import CompletionResult, ModelInfo, Provider, ProviderError
from .bedrock_provider import BedrockProvider
from .openai_provider import OpenAIProvider
from .openrouter_provider import OpenRouterProvider

__all__ = [
    "AnthropicProvider",
    "BedrockProvider",
    "CompletionResult",
    "ModelInfo",
    "OpenAIProvider",
    "OpenRouterProvider",
    "Provider",
    "ProviderError",
    "build_providers",
]


def build_providers(creds: dict) -> dict[str, Provider]:
    """Build only the providers for which the user has supplied credentials.

    `creds` mirrors the session "credentials" dict — see app/config.py.
    """
    providers: dict[str, Provider] = {}

    if key := creds.get("openai_api_key"):
        providers["openai"] = OpenAIProvider(api_key=key, base_url=creds.get("openai_base_url") or "https://api.openai.com/v1")

    if key := creds.get("anthropic_api_key"):
        providers["anthropic"] = AnthropicProvider(api_key=key)

    if key := creds.get("openrouter_api_key"):
        providers["openrouter"] = OpenRouterProvider(api_key=key)

    if (ak := creds.get("bedrock_access_key")) and (sk := creds.get("bedrock_secret_key")):
        providers["bedrock"] = BedrockProvider(
            access_key=ak,
            secret_key=sk,
            region=creds.get("bedrock_region") or "us-east-1",
            session_token=creds.get("bedrock_session_token") or None,
        )

    return providers
