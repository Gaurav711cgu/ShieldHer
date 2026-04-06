import re
from typing import List, Optional, Dict, Any


HELPLINES = {
    "police": {"name": "Police", "number": "100", "available": "24/7"},
    "women": {"name": "Women Helpline", "number": "1091", "available": "24/7"},
    "ncw": {"name": "National Commission for Women", "number": "7827170170", "available": "24/7"},
    "ambulance": {"name": "Ambulance", "number": "108", "available": "24/7"},
    "cyber": {"name": "Cyber Crime Helpline", "number": "1930", "available": "24/7"},
    "childline": {"name": "Childline", "number": "1098", "available": "24/7"},
    "one_stop": {"name": "One Stop Centre", "number": "181", "available": "24/7"},
    "domestic": {"name": "iCall (Domestic Violence)", "number": "9152987821", "available": "Mon-Sat 8am-10pm"},
}

KNOWLEDGE_BASE = {
    "helplines": {
        "keywords": ["helpline", "number", "call", "contact", "phone", "emergency number"],
        "response": "Here are the most important helplines in India:\n\n🚨 **Police**: 100\n👩 **Women Helpline**: 1091\n📞 **NCW Helpline**: 7827170170\n🏥 **Ambulance**: 108\n💻 **Cyber Crime**: 1930\n🏠 **One Stop Centre**: 181\n\nAll these are **free and available 24/7**. You can call from any phone, even without a SIM balance.",
        "type": "helplines",
        "actions": ["Call Women Helpline (1091)", "Call Police (100)", "Find nearest One Stop Centre"],
    },
    "fir": {
        "keywords": ["fir", "police complaint", "file complaint", "report crime", "register case"],
        "response": "**How to File an FIR (First Information Report)**\n\n1. **Go to any police station** — you can file a Zero FIR at any station in India, not just your local one\n2. **Demand a copy** of your FIR — it is your legal right under Section 154 CrPC\n3. **Online option**: file at [cybercrime.gov.in](https://cybercrime.gov.in) for cyber crimes\n4. **If police refuse**: contact the Superintendent of Police or file with NHRC\n5. **Take someone with you** if possible for support\n6. **Document everything**: screenshots, messages, witnesses\n\n💡 Tip: You have the right to request a female officer while filing.",
        "type": "fir_guide",
        "actions": ["File complaint at cybercrime.gov.in", "Call Women Helpline for support (1091)", "Contact NCW (7827170170)"],
    },
    "rights": {
        "keywords": ["rights", "laws", "legal", "act", "protection", "what can i do", "legally"],
        "response": "**Your Key Legal Rights in India**\n\n⚖️ **Zero FIR**: File at ANY police station — Section 154 CrPC\n🏢 **POSH Act 2013**: Protection from workplace sexual harassment\n🏠 **DV Act 2005**: Protection from domestic violence — includes emotional abuse\n📱 **IT Act Section 67**: Cyberstalking and online harassment is a crime\n👮 **Female Officer Right**: Demand a female officer for sensitive complaints\n🚫 **Stalking is a crime**: IPC Section 354D — up to 3-5 years imprisonment\n\nWould you like details on any specific law?",
        "type": "legal_rights",
        "actions": ["File FIR for harassment", "Contact NCW for legal guidance", "Reach out to a lawyer"],
    },
    "domestic_violence": {
        "keywords": ["domestic violence", "husband", "partner", "home abuse", "family abuse", "beating at home"],
        "response": "**Domestic Violence — You Are Not Alone**\n\nThe Protection of Women from Domestic Violence Act 2005 covers:\n✅ Physical, emotional, sexual, and economic abuse\n✅ Abuse by any family member, not just spouse\n✅ Right to **stay in your shared home** even during proceedings\n✅ Protection orders, residence orders, and compensation\n\n**Immediate steps:**\n1. Call **181** (One Stop Centre) for confidential support\n2. Reach **iCall**: 9152987821 for counseling\n3. You can leave home without being arrested for abandonment\n\nYour safety comes first. Please reach out for help.",
        "type": "domestic_support",
        "actions": ["Call One Stop Centre (181)", "Call iCall Counseling (9152987821)", "Find nearest shelter"],
    },
    "stalking": {
        "keywords": ["stalking", "following me", "someone following", "being followed", "watching me"],
        "response": "**Stalking is a Crime in India**\n\nUnder IPC Section 354D, stalking is punishable by:\n🔴 First offence: up to 3 years imprisonment + fine\n🔴 Repeat offence: up to 5 years imprisonment\n\n**What to do right now:**\n1. **Document everything** — save all messages, note dates/times/locations\n2. **Tell someone trusted** — don't face this alone\n3. **File an FIR** — you don't need proof, your complaint is enough to start\n4. **Change your routine** temporarily if safe to do so\n5. **Block on all platforms** and report to the platform\n\nCall Women Helpline 1091 for guidance.",
        "type": "stalking_support",
        "actions": ["Call Police (100)", "File cybercrime complaint (1930)", "Call Women Helpline (1091)"],
    },
    "cyber": {
        "keywords": ["cyber", "online", "morphed", "photos shared", "revenge", "social media", "hacking", "threat online"],
        "response": "**Cyber Crimes Against Women**\n\nRelevant laws:\n📱 **IT Act Section 66E**: Violation of privacy — up to 3 years\n📱 **IT Act Section 67**: Publishing obscene content — up to 5 years\n📱 **IPC 354D**: Cyberstalking — up to 3 years\n\n**Report immediately:**\n1. **cybercrime.gov.in** — India's official cyber crime portal\n2. **Helpline 1930** — National Cyber Crime Helpline\n3. Report to the platform (Instagram/WhatsApp/etc.)\n4. File an FIR at your nearest police station\n\n**Preserve evidence** — screenshot everything before reporting.",
        "type": "cyber_safety",
        "actions": ["Report at cybercrime.gov.in", "Call Cyber Helpline (1930)", "File police complaint"],
    },
}


class LegalChatbot:
    def __init__(self):
        self._ready = True

    def is_ready(self):
        return self._ready

    async def respond(
        self,
        message: str,
        conversation_history: List[Dict] = [],
        user_location: Optional[Dict] = None,
    ) -> dict:
        msg_lower = message.lower().strip()

        # Emergency detection
        emergency_words = ["immediate danger", "being attacked", "help me now", "someone is hurting", "attacked right now"]
        if any(e in msg_lower for e in emergency_words):
            return {
                "reply": "🚨 **YOUR SAFETY IS THE TOP PRIORITY RIGHT NOW**\n\nPlease:\n1. **Call 100 (Police) immediately** if you can\n2. **Activate SOS** on the ShieldHer app\n3. Move to a public place if possible\n4. Make noise to attract attention\n\nHelplines are available 24/7:\n• Police: **100**\n• Women Helpline: **1091**",
                "type": "emergency",
                "suggested_actions": ["Activate SOS", "Call Police (100)", "Call Women Helpline (1091)"],
                "helplines": [HELPLINES["police"], HELPLINES["women"]],
                "confidence": 1.0,
            }

        # Match knowledge base
        best_match = None
        best_score = 0
        for key, entry in KNOWLEDGE_BASE.items():
            score = sum(1 for kw in entry["keywords"] if kw in msg_lower)
            if score > best_score:
                best_score = score
                best_match = entry

        if best_match and best_score > 0:
            helplines_data = None
            if best_match["type"] == "helplines":
                helplines_data = list(HELPLINES.values())

            return {
                "reply": best_match["response"],
                "type": best_match["type"],
                "suggested_actions": best_match.get("actions", []),
                "helplines": helplines_data,
                "confidence": min(0.99, 0.7 + best_score * 0.1),
            }

        # Generic fallback
        return {
            "reply": "I'm your ShieldHer legal assistant. I can help with:\n\n• 📞 Emergency helpline numbers\n• ⚖️ Your legal rights in India\n• 📋 How to file an FIR\n• 🏠 Domestic violence support\n• 👁️ Stalking and cybercrime laws\n\nWhat would you like to know?",
            "type": "general",
            "suggested_actions": ["Show helplines", "Know my rights", "How to file FIR"],
            "helplines": None,
            "confidence": 0.9,
        }
