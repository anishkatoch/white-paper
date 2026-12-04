from __future__ import annotations

import sacrebleu


def translation_metrics(hypothesis: str, reference: str) -> dict:
    """Reference-based automatic metrics. Only meaningful when a human reference
    translation is supplied -- otherwise skip these and rely on the LLM judge."""
    if not hypothesis.strip() or not reference.strip():
        return {"bleu": None, "chrf": None}
    bleu = sacrebleu.corpus_bleu([hypothesis], [[reference]])
    chrf = sacrebleu.corpus_chrf([hypothesis], [[reference]])
    return {"bleu": round(bleu.score, 2), "chrf": round(chrf.score, 2)}
