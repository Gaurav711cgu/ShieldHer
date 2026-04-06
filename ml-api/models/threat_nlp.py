import os
import re
from typing import List


THREAT_KEYWORDS = {
    "critical": ["kill", "murder", "rape", "attack now", "i will hurt", "you will die", "kidnap"],
    "high": ["follow you", "watching you", "i know where", "come outside", "hurt you",
             "beat you", "touch you", "harm", "stalking", "threatening"],
    "medium": ["don't ignore", "you'll regret", "better watch", "keep quiet",
               "or else", "better listen", "not safe", "unsafe"],
    "low": ["weird feeling", "uncomfortable", "scared", "unsafe area", "someone following"],
}

SAFE_WORDS_DEFAULT = ["help me", "in danger", "call police", "not safe", "sos", "emergency"]


class ThreatClassifier:
    def __init__(self):
        self._pipeline = None
        self._ready = False

    def _load_model(self):
        if self._pipeline is None:
            try:
                from transformers import pipeline
                model_name = os.getenv("HF_MODEL_NAME", "distilbert-base-uncased-finetuned-sst-2-english")
                print(f"🤖 Loading threat classifier: {model_name}")
                self._pipeline = pipeline("text-classification", model=model_name)
                self._ready = True
                print("✅ Threat classifier loaded")
            except Exception as e:
                print(f"⚠️  HuggingFace model unavailable — using rule-based: {e}")
                self._pipeline = "fallback"
                self._ready = True

    def is_ready(self):
        return self._ready

    async def classify(self, text: str) -> dict:
        self._load_model()
        text_lower = text.lower()

        # Rule-based keyword detection (fast + reliable)
        detected_level = "none"
        keywords_found = []

        for level in ["critical", "high", "medium", "low"]:
            for kw in THREAT_KEYWORDS[level]:
                if kw in text_lower:
                    keywords_found.append(kw)
                    if detected_level == "none" or _severity(level) > _severity(detected_level):
                        detected_level = level

        # Check safe word
        safe_word_detected = any(sw in text_lower for sw in SAFE_WORDS_DEFAULT)

        confidence = 0.9 if keywords_found else 0.6

        # If transformer available, use it for sentiment boost
        if self._pipeline and self._pipeline != "fallback" and len(text) > 10:
            try:
                result = self._pipeline(text[:512])[0]
                # NEGATIVE sentiment increases threat confidence
                if result["label"] == "NEGATIVE" and result["score"] > 0.8:
                    if detected_level == "none":
                        detected_level = "low"
                    confidence = min(0.99, confidence * result["score"] * 1.1)
            except Exception:
                pass

        threat_type = _infer_type(keywords_found) if keywords_found else None

        return {
            "threat_level": detected_level,
            "confidence": round(confidence, 3),
            "threat_type": threat_type,
            "keywords": keywords_found,
            "safe_word_detected": safe_word_detected,
        }


def _severity(level: str) -> int:
    return {"none": 0, "low": 1, "medium": 2, "high": 3, "critical": 4}.get(level, 0)


def _infer_type(keywords: List[str]) -> str:
    physical = ["kill", "attack", "beat", "hurt", "touch", "rape", "murder"]
    stalking = ["follow", "watching", "i know where", "stalking"]
    verbal = ["regret", "better watch", "or else", "keep quiet"]

    for kw in keywords:
        if any(p in kw for p in physical):
            return "physical"
        if any(s in kw for s in stalking):
            return "stalking"
        if any(v in kw for v in verbal):
            return "verbal"
    return "harassment"
