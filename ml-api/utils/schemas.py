from pydantic import BaseModel
from typing import Optional, List, Dict, Any


class AudioAnalysisRequest(BaseModel):
    audio_base64: str
    mime_type: str = "audio/wav"


class AudioAnalysisResponse(BaseModel):
    distress_level: float          # 0.0 - 1.0
    confidence: float
    keywords_detected: List[str]
    transcription: Optional[str]
    emotion: Optional[str]         # scared, angry, calm, crying
    auto_sos_recommended: bool
    processing_time_ms: int


class TextAnalysisRequest(BaseModel):
    text: str


class TextAnalysisResponse(BaseModel):
    threat_level: str              # none, low, medium, high, critical
    confidence: float
    threat_type: Optional[str]     # harassment, stalking, physical, verbal
    keywords: List[str]
    safe_word_detected: bool


class ConversationMessage(BaseModel):
    role: str                      # user or assistant
    content: str


class ChatRequest(BaseModel):
    message: str
    conversation_history: List[ConversationMessage] = []
    user_location: Optional[Dict[str, Any]] = None


class ChatResponse(BaseModel):
    reply: str
    type: str                      # helplines, legal_rights, fir_guide, general, emergency
    suggested_actions: List[str] = []
    helplines: Optional[List[Dict]] = None
    confidence: float = 1.0
