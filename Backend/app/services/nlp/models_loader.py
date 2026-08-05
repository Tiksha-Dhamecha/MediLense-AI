"""Optional deep-learning backends (Transformers / spaCy / LayoutLM).

These enhance the rule-based pipeline when installed. Failures are non-fatal.
"""

from __future__ import annotations

import logging
from functools import lru_cache
from typing import Any

logger = logging.getLogger(__name__)

_SUMMARIZER = None
_SUMMARIZER_FAILED = False


def enrich_with_optional_models(
    text: str,
    tests: list[dict[str, Any]],
    clinical: dict[str, Any],
    warnings: list[str],
) -> None:
    """Optionally enrich clinical entity lists using spaCy / transformers NER."""
    try:
        nlp = _get_spacy()
        if nlp is not None:
            doc = nlp(text[:100000])
            for ent in getattr(doc, "ents", []):
                label = (ent.label_ or "").upper()
                item = {
                    "text": ent.text,
                    "source_text": ent.text,
                    "context": "present",
                    "label": label,
                }
                if label in {"DISEASE", "CONDITION", "PROBLEM"}:
                    clinical.setdefault("conditions", []).append(item)
                elif label in {"CHEM", "DRUG", "MEDICATION"}:
                    clinical.setdefault("medications", []).append(item)
                elif label in {"PROCEDURE", "TEST"}:
                    clinical.setdefault("procedures", []).append(item)
            warnings.append("spaCy entity enrichment applied.")
    except Exception as exc:  # noqa: BLE001
        logger.debug("spaCy enrichment skipped: %s", exc)

    # PubMedBERT / BioClinicalBERT style token classification is model-specific;
    # we probe for a lightweight HF NER pipeline if configured.
    try:
        ner = _get_hf_ner()
        if ner is not None:
            # Limit length for CPU safety
            snippet = text[:2500]
            preds = ner(snippet)
            for p in preds:
                word = str(p.get("word") or p.get("entity_group") or "").replace("##", "")
                if len(word) < 3:
                    continue
                group = str(p.get("entity_group") or p.get("entity") or "").upper()
                item = {
                    "text": word,
                    "source_text": word,
                    "context": "present",
                    "label": group,
                    "score": float(p.get("score") or 0),
                }
                if "DISEASE" in group or "CONDITION" in group:
                    clinical.setdefault("conditions", []).append(item)
                elif "DRUG" in group or "CHEM" in group:
                    clinical.setdefault("medications", []).append(item)
            warnings.append("Transformer NER enrichment applied.")
    except Exception as exc:  # noqa: BLE001
        logger.debug("HF NER skipped: %s", exc)


def maybe_generate_summary(
    *,
    report_types: list[str],
    tests: list[dict[str, Any]],
    clinical: dict[str, Any],
) -> dict[str, str] | None:
    """Controlled summarization from structured JSON via FLAN-T5/BART if available."""
    summarizer = _get_summarizer()
    if summarizer is None:
        return None

    facts = []
    facts.append(f"Report types: {', '.join(report_types)}.")
    for t in tests[:20]:
        facts.append(
            f"{t.get('test_name')}: {t.get('value')} {t.get('unit') or ''} "
            f"status={t.get('status')} "
            f"ref={t.get('reference_low')}-{t.get('reference_high')}."
        )
    for bucket in ("negated_findings", "possible_findings", "historical_findings"):
        for item in clinical.get(bucket) or []:
            facts.append(f"{bucket}: {item.get('text')} context={item.get('context')}.")

    prompt = (
        "Summarize these verified medical-report facts for a patient in short clear sentences. "
        "Do not diagnose. Do not prescribe. Do not invent values. "
        "Say when values are outside printed ranges. "
        "Preserve negation and uncertainty.\n\n"
        + "\n".join(facts)
    )
    try:
        out = summarizer(
            prompt,
            max_new_tokens=220,
            do_sample=False,
            truncation=True,
        )
        text = out[0]["generated_text"] if isinstance(out, list) else str(out)
        # Some models echo the prompt — keep the last paragraph-ish chunk
        if "Preserve negation" in text:
            text = text.split("Preserve negation")[-1]
            text = text.split("\n\n")[-1]
        return {"simple_summary": text.strip()}
    except Exception as exc:  # noqa: BLE001
        logger.warning("Generative summary failed: %s", exc)
        return None


@lru_cache(maxsize=1)
def _get_spacy():
    try:
        import spacy

        for model in ("en_core_sci_sm", "en_core_web_sm"):
            try:
                return spacy.load(model)
            except Exception:  # noqa: BLE001
                continue
        # medspacy pipeline if installed
        try:
            import medspacy

            return medspacy.load()
        except Exception:  # noqa: BLE001
            return None
    except Exception:  # noqa: BLE001
        return None


@lru_cache(maxsize=1)
def _get_hf_ner():
    try:
        from transformers import pipeline

        # Public biomedical NER (lightweight enough for optional use)
        return pipeline(
            "token-classification",
            model="dslim/bert-base-NER",
            aggregation_strategy="simple",
        )
    except Exception:  # noqa: BLE001
        return None


def _get_summarizer():
    global _SUMMARIZER, _SUMMARIZER_FAILED
    if _SUMMARIZER_FAILED:
        return None
    if _SUMMARIZER is not None:
        return _SUMMARIZER
    try:
        from transformers import pipeline

        # Prefer FLAN-T5 small for CPU
        _SUMMARIZER = pipeline(
            "text2text-generation",
            model="google/flan-t5-small",
        )
        return _SUMMARIZER
    except Exception as exc:  # noqa: BLE001
        logger.info("Summarizer unavailable: %s", exc)
        _SUMMARIZER_FAILED = True
        return None


def layoutlm_unavailable_reason() -> str:
    return (
        "LayoutLMv3 is optional and used only when OCR bounding boxes are supplied. "
        "Install transformers + torch and pass layout_boxes to enable table-row association."
    )
