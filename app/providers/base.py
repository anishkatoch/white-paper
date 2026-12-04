from __future__ import annotations

import time
from dataclasses import dataclass, field


@dataclass
class ModelInfo:
    id: str
    provider: str
    label: str = ""

    def __post_init__(self) -> None:
        if not self.label:
            self.label = self.id


@dataclass
class CompletionResult:
    provider: str
    model: str
    text: str = ""
    latency_s: float = 0.0
    input_tokens: int | None = None
    output_tokens: int | None = None
    error: str | None = None
    raw: dict = field(default_factory=dict)


class ProviderError(RuntimeError):
    pass


class Provider:
    """Common interface every backend (OpenAI, Anthropic, Bedrock, OpenRouter) implements."""

    name: str = "base"

    async def list_models(self) -> list[ModelInfo]:
        raise NotImplementedError

    async def complete(
        self,
        model: str,
        system: str,
        user: str,
        max_tokens: int = 1024,
        temperature: float = 0.3,
    ) -> CompletionResult:
        raise NotImplementedError

    @staticmethod
    def _timed() -> float:
        return time.perf_counter()
