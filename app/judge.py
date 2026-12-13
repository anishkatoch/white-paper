from __future__ import annotations

import json
import re

from .providers import CompletionResult, Provider

_JSON_BLOCK = re.compile(r"\{.*\}", re.DOTALL)

TRANSLATION_RUBRIC = """You are a strict bilingual translation quality evaluator.

Source ({src_lang}): {source}

Candidate translation ({tgt_lang}): {candidate}

{reference_block}
Score the candidate translation on these dimensions, each 1-10 (10 = best):
- fluency: is it grammatically correct and well-formed in {tgt_lang}?
- accuracy: does it preserve the full meaning of the source, with nothing added, dropped, or mistranslated?
- nativeness: would a native {tgt_lang} speaker believe this was written natively, rather than literally/machine translated? Penalize awkward literal phrasing, wrong idioms, unnatural word order, or register mismatches.
- overall: your holistic 1-10 quality score.

Respond with ONLY a JSON object, no markdown fences, no commentary, in exactly this shape:
{{"fluency": <int>, "accuracy": <int>, "nativeness": <int>, "overall": <int>, "explanation": "<one or two sentences on the main strengths/weaknesses>"}}
"""

GENERATION_RUBRIC = """You are a strict evaluator of AI-generated text.

Prompt given to the model: {source}

Model's response: {candidate}

Score the response on these dimensions, each 1-10 (10 = best):
- relevance: does it actually address the prompt?
- coherence: is it well-organized, logically consistent, and clearly written?
- correctness: is it factually/technically correct, with no hallucinations or errors?
- overall: your holistic 1-10 quality score.

Respond with ONLY a JSON object, no markdown fences, no commentary, in exactly this shape:
{{"relevance": <int>, "coherence": <int>, "correctness": <int>, "overall": <int>, "explanation": "<one or two sentences on the main strengths/weaknesses>"}}
"""


def _build_prompt(task_type: str, source: str, candidate: str, *, src_lang: str = "", tgt_lang: str = "", reference: str = "") -> str:
    if task_type == "translation":
        reference_block = f"Human reference translation: {reference}\n" if reference.strip() else ""
        return TRANSLATION_RUBRIC.format(
            src_lang=src_lang or "source language",
            tgt_lang=tgt_lang or "target language",
            source=source,
            candidate=candidate or "(empty / failed output)",
            reference_block=reference_block,
        )
    return GENERATION_RUBRIC.format(source=source, candidate=candidate or "(empty / failed output)")


def _parse_json(text: str) -> dict:
    text = text.strip()
    text = re.sub(r"^```(?:json)?", "", text).strip()
    text = re.sub(r"```$", "", text).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        match = _JSON_BLOCK.search(text)
        if match:
            try:
                return json.loads(match.group(0))
            except json.JSONDecodeError:
                pass
    return {"error": "could_not_parse_judge_output", "raw": text[:500]}


async def judge_output(
    judge_provider: Provider,
    judge_model: str,
    task_type: str,
    source: str,
    candidate: str,
    *,
    src_lang: str = "",
    tgt_lang: str = "",
    reference: str = "",
) -> dict:
    prompt = _build_prompt(task_type, source, candidate, src_lang=src_lang, tgt_lang=tgt_lang, reference=reference)
    result: CompletionResult = await judge_provider.complete(
        model=judge_model,
        system="You are a meticulous, consistent evaluator. Always answer with valid JSON only.",
        user=prompt,
        # Generous enough that a reasoning-style judge model (gpt-5/gpt-6 family) has
        # room for hidden reasoning tokens before it writes the visible JSON verdict.
        max_tokens=1500,
        temperature=0.0,
    )
    if result.error:
        return {"error": result.error}
    if not (result.text or "").strip():
        return {"error": "judge returned no visible output (likely spent its whole budget on hidden reasoning)"}
    return _parse_json(result.text)
