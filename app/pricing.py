from __future__ import annotations

# Pricing is USD per 1,000,000 tokens, taken from each vendor's public pricing page.
# This table does not auto-update -- re-check it periodically since vendors change
# prices. A model id not covered here falls back to an unknown size/cost rather than
# a guessed one.
#
# Matching is by substring against the lowercased model id, longest pattern wins, so
# e.g. "gpt-4o-mini-2024-07-18" matches the "gpt-4o-mini" row rather than "gpt-4o".

_TABLE: list[tuple[str, str, float, float]] = [
    # pattern, size tier, price_in per 1M tokens, price_out per 1M tokens
    # --- OpenAI ---
    ("gpt-5-nano", "small", 0.05, 0.40),
    ("gpt-5-mini", "small", 0.25, 2.00),
    ("gpt-5", "plus", 1.25, 10.00),
    ("gpt-4.1-nano", "small", 0.10, 0.40),
    ("gpt-4.1-mini", "small", 0.40, 1.60),
    ("gpt-4.1", "medium", 2.00, 8.00),
    ("gpt-4o-mini", "small", 0.15, 0.60),
    ("chatgpt-4o-latest", "medium", 5.00, 15.00),
    ("gpt-4o", "medium", 2.50, 10.00),
    ("o1-mini", "small", 1.10, 4.40),
    ("o1", "plus", 15.00, 60.00),
    ("o3-mini", "small", 1.10, 4.40),
    ("o3", "big", 2.00, 8.00),
    ("o4-mini", "small", 1.10, 4.40),
    # gpt-5.1 and newer: Standard-tier, short-context (<272K input tokens) rates from
    # https://developers.openai.com/docs/pricing. Several of these (gpt-5.4, gpt-5.4-pro,
    # gpt-5.5, gpt-5.5-pro) charge a higher rate past 272K input tokens that this table
    # does not account for.
    ("o3-pro", "pro", 20.00, 80.00),
    ("gpt-5-pro", "pro", 15.00, 120.00),
    ("gpt-5.1", "plus", 1.25, 10.00),
    ("gpt-5.2-pro", "pro", 21.00, 168.00),
    ("gpt-5.2", "plus", 1.75, 14.00),
    ("gpt-5.3-codex", "codex", 1.75, 14.00),
    ("gpt-5.4-mini", "small", 0.75, 4.50),
    ("gpt-5.4-nano", "small", 0.20, 1.25),
    ("gpt-5.4-pro", "pro", 30.00, 180.00),
    ("gpt-5.4", "plus", 2.50, 15.00),
    ("gpt-5.5-pro", "pro", 30.00, 180.00),
    ("gpt-5.5", "plus", 5.00, 30.00),
    ("gpt-5.6-luna", "small", 0.20, 1.20),
    ("gpt-5.6-sol", "plus", 5.00, 30.00),
    ("gpt-5.6-terra", "medium", 2.00, 12.00),
    ("gpt-6-astra", "big", 10.00, 50.00),
    ("gpt-6-luna", "small", 0.10, 0.50),
    ("gpt-6-sol", "medium", 2.00, 10.00),
    ("gpt-6.1-sol", "medium", 2.00, 10.00),
    ("gpt-6.1-terra", "small", 1.00, 5.00),
    ("gpt-6.2-astra", "big", 8.00, 40.00),
    ("gpt-6.2-sol", "medium", 2.00, 10.00),
    # --- Anthropic ---
    ("claude-opus-4", "plus", 15.00, 75.00),
    ("claude-3-opus", "plus", 15.00, 75.00),
    ("claude-sonnet-4", "medium", 3.00, 15.00),
    ("claude-3-7-sonnet", "medium", 3.00, 15.00),
    ("claude-3-5-sonnet", "medium", 3.00, 15.00),
    ("claude-haiku-4", "small", 1.00, 5.00),
    ("claude-3-5-haiku", "small", 1.00, 5.00),
    ("claude-3-haiku", "small", 0.25, 1.25),
    # --- Meta Llama (Bedrock / OpenRouter) ---
    ("llama3-1-405b", "plus", 2.40, 2.40),
    ("llama3-1-70b", "big", 0.72, 0.72),
    ("llama3-1-8b", "small", 0.10, 0.10),
    ("llama3-70b", "big", 0.72, 0.72),
    ("llama3-8b", "small", 0.10, 0.10),
    # --- Amazon Nova (Bedrock) ---
    ("nova-pro", "medium", 0.80, 3.20),
    ("nova-lite", "small", 0.06, 0.24),
    ("nova-micro", "small", 0.035, 0.14),
    # --- Mistral ---
    ("mistral-large", "medium", 2.00, 6.00),
    ("mistral-small", "small", 0.20, 0.60),
    # --- Google Gemini (via OpenRouter) ---
    ("gemini-2.5-pro", "big", 1.25, 10.00),
    ("gemini-2.5-flash", "small", 0.30, 2.50),
    ("gemini-1.5-pro", "big", 1.25, 5.00),
    ("gemini-1.5-flash", "small", 0.075, 0.30),
    # --- DeepSeek ---
    ("deepseek-r1", "big", 0.55, 2.19),
    ("deepseek-chat", "medium", 0.27, 1.10),
]


def lookup(model_id: str) -> tuple[str | None, float | None, float | None]:
    """Best-effort (size_tier, price_in_per_million, price_out_per_million) for a
    model id. Returns (None, None, None) when the model isn't in the table."""
    mid = model_id.lower()
    best: tuple[str, str, float, float] | None = None
    for pattern, tier, price_in, price_out in _TABLE:
        if pattern in mid and (best is None or len(pattern) > len(best[0])):
            best = (pattern, tier, price_in, price_out)
    if best is None:
        return None, None, None
    return best[1], best[2], best[3]


def estimate_cost(
    model_id: str, input_tokens: int | None, output_tokens: int | None
) -> tuple[str | None, float | None]:
    """(size_tier, cost_usd) for one completion, using its actual token counts.
    cost_usd is None when the model's pricing isn't known or usage wasn't reported."""
    tier, price_in, price_out = lookup(model_id)
    if tier is None:
        return None, None
    if input_tokens is None or output_tokens is None:
        return tier, None
    cost = (input_tokens * price_in + output_tokens * price_out) / 1_000_000
    return tier, cost
