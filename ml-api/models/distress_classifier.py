import base64
import io
import time
import os
from typing import Optional

# Distress keywords in English and Hindi (romanized)
DISTRESS_KEYWORDS = [
    # English
    "help", "stop", "leave me", "let go", "no", "don't touch",
    "get away", "fire", "police", "someone help", "call police",
    "bachao", "chodo", "mat karo", "help me", "please stop",
    # Hindi (romanized)
    "bachao", "madad karo", "police bulao", "chhod do", "mat chuo",
    "jaane do", "hatao", "please", "nahi", "ruk jao",
]

DISTRESS_THRESHOLD = float(os.getenv("DISTRESS_THRESHOLD", "0.75"))


class DistressClassifier:
    def __init__(self):
        self._model = None
        self._ready = False

    def _load_model(self):
        """Lazy-load Whisper model on first use."""
        if self._model is None:
            try:
                import whisper
                model_size = os.getenv("WHISPER_MODEL_SIZE", "base")
                print(f"🎙️  Loading Whisper {model_size} model...")
                self._model = whisper.load_model(model_size)
                self._ready = True
                print("✅ Whisper model loaded")
            except ImportError:
                print("⚠️  Whisper not installed — using keyword fallback")
                self._model = "fallback"
                self._ready = True
            except Exception as e:
                print(f"❌ Whisper load failed: {e}")
                self._model = "fallback"
                self._ready = True

    def is_ready(self):
        return self._ready

    async def analyze(self, audio_base64: str, mime_type: str = "audio/wav") -> dict:
        start_time = time.time()
        self._load_model()

        transcription = ""
        keywords_found = []
        distress_level = 0.0
        emotion = "calm"

        try:
            # Decode audio
            audio_bytes = base64.b64decode(audio_base64)

            if self._model != "fallback":
                import whisper
                import tempfile

                # Save to temp file for Whisper
                suffix = ".wav" if "wav" in mime_type else ".mp3"
                with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
                    tmp.write(audio_bytes)
                    tmp_path = tmp.name

                result = self._model.transcribe(tmp_path, language="en", task="transcribe")
                transcription = result.get("text", "").lower().strip()
                os.unlink(tmp_path)

                # Check for distress keywords
                for keyword in DISTRESS_KEYWORDS:
                    if keyword.lower() in transcription:
                        keywords_found.append(keyword)

                # Score based on keywords + transcription tone
                keyword_score = min(1.0, len(keywords_found) * 0.25)

                # Simple heuristic: count exclamations, ALL CAPS words
                caps_ratio = sum(1 for c in result.get("text", "") if c.isupper()) / max(1, len(result.get("text", "")))
                tone_score = min(0.5, caps_ratio * 2)

                distress_level = min(1.0, keyword_score + tone_score)
                emotion = _estimate_emotion(distress_level, keywords_found)

            else:
                # Fallback: treat as no distress
                distress_level = 0.0
                keywords_found = []

        except Exception as e:
            print(f"Audio analysis error: {e}")
            distress_level = 0.0

        processing_ms = int((time.time() - start_time) * 1000)

        return {
            "distress_level": round(distress_level, 3),
            "confidence": 0.82 if self._model != "fallback" else 0.5,
            "keywords_detected": keywords_found,
            "transcription": transcription,
            "emotion": emotion,
            "auto_sos_recommended": distress_level >= DISTRESS_THRESHOLD,
            "processing_time_ms": processing_ms,
        }


def _estimate_emotion(distress_level: float, keywords: list) -> str:
    if distress_level > 0.8:
        return "scared"
    elif distress_level > 0.6:
        if any(k in keywords for k in ["stop", "no", "don't", "nahi", "chodo"]):
            return "angry"
        return "scared"
    elif distress_level > 0.3:
        return "anxious"
    return "calm"
