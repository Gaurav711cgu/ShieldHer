from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import os

load_dotenv()

from models.distress_classifier import DistressClassifier
from models.threat_nlp import ThreatClassifier
from models.chatbot import LegalChatbot
from utils.schemas import (
    AudioAnalysisRequest, AudioAnalysisResponse,
    TextAnalysisRequest, TextAnalysisResponse,
    ChatRequest, ChatResponse,
)

app = FastAPI(
    title="ShieldHer ML API",
    description="AI/ML microservices for ShieldHer women's safety platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize models (lazy loading on first use)
distress_classifier = DistressClassifier()
threat_classifier = ThreatClassifier()
legal_chatbot = LegalChatbot()


@app.get("/")
async def root():
    return {"service": "ShieldHer ML API", "status": "running", "version": "1.0.0"}


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "models": {
            "distress_classifier": distress_classifier.is_ready(),
            "threat_classifier": threat_classifier.is_ready(),
            "chatbot": legal_chatbot.is_ready(),
        },
    }


@app.post("/analyze-distress", response_model=AudioAnalysisResponse)
async def analyze_distress(request: AudioAnalysisRequest):
    """
    Analyze audio for distress signals.
    Accepts base64-encoded audio data.
    Returns distress level (0-1), detected keywords, and SOS recommendation.
    """
    try:
        result = await distress_classifier.analyze(
            audio_base64=request.audio_base64,
            mime_type=request.mime_type,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Audio analysis failed: {str(e)}")


@app.post("/analyze-threat", response_model=TextAnalysisResponse)
async def analyze_threat(request: TextAnalysisRequest):
    """
    Classify text for threat/danger signals.
    Used for message monitoring and safe-word detection.
    """
    try:
        result = await threat_classifier.classify(text=request.text)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Threat analysis failed: {str(e)}")


@app.post("/chatbot", response_model=ChatResponse)
async def chatbot(request: ChatRequest):
    """
    Legal rights chatbot for women's safety.
    Provides information about laws, helplines, and guidance.
    """
    try:
        result = await legal_chatbot.respond(
            message=request.message,
            conversation_history=request.conversation_history,
            user_location=request.user_location,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chatbot error: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
