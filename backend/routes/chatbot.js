const express = require('express');
const router = express.Router();
const axios = require('axios');
const { protect } = require('../middleware/auth');

const ML_API = process.env.ML_API_URL || 'http://localhost:8000';

// POST /api/chatbot/message
router.post('/message', protect, async (req, res, next) => {
  try {
    const { message, conversationHistory = [] } = req.body;
    if (!message) return res.status(400).json({ error: 'Message required' });

    try {
      const response = await axios.post(`${ML_API}/chatbot`, {
        message,
        conversation_history: conversationHistory,
        user_location: req.body.location,
      }, { timeout: 15000 });

      res.json(response.data);
    } catch (mlError) {
      // Fallback: rule-based responses
      res.json(getFallbackResponse(message));
    }
  } catch (error) {
    next(error);
  }
});

// POST /api/chatbot/analyze-audio
router.post('/analyze-audio', protect, async (req, res, next) => {
  try {
    const { audioBase64, mimeType = 'audio/wav' } = req.body;
    if (!audioBase64) return res.status(400).json({ error: 'Audio data required' });

    try {
      const response = await axios.post(`${ML_API}/analyze-distress`, {
        audio_base64: audioBase64,
        mime_type: mimeType,
      }, { timeout: 30000 });

      // Auto-trigger SOS if high distress detected
      if (response.data.distress_level > 0.85) {
        res.json({ ...response.data, autoSOSRecommended: true });
      } else {
        res.json(response.data);
      }
    } catch (mlError) {
      res.json({ distress_level: 0, keywords: [], autoSOSRecommended: false, fallback: true });
    }
  } catch (error) {
    next(error);
  }
});

// POST /api/chatbot/analyze-text
router.post('/analyze-text', protect, async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: 'Text required' });

    try {
      const response = await axios.post(`${ML_API}/analyze-threat`, { text }, { timeout: 10000 });
      res.json(response.data);
    } catch (mlError) {
      res.json({ threat_level: 'unknown', confidence: 0, fallback: true });
    }
  } catch (error) {
    next(error);
  }
});

function getFallbackResponse(message) {
  const msg = message.toLowerCase();
  if (msg.includes('helpline') || msg.includes('number') || msg.includes('call')) {
    return {
      reply: `Important helplines in India:\n\n🚨 Police: 100\n👩 Women Helpline: 1091\n📞 National Women Commission: 7827170170\n🏥 Ambulance: 108\n📱 Cyber Crime: 1930\n\nAll these are free, 24/7 services.`,
      type: 'helplines',
    };
  }
  if (msg.includes('rights') || msg.includes('harassment') || msg.includes('law')) {
    return {
      reply: `Your legal rights in India:\n\n✅ Right to file a Zero FIR at any police station (not just your local one)\n✅ Protection of Women from Domestic Violence Act 2005\n✅ Sexual Harassment at Workplace Act (POSH) 2013\n✅ You can demand a female officer when filing a complaint\n✅ Your complaint MUST be registered — refusal is an offense\n\nWould you like details on any specific right?`,
      type: 'legal_rights',
    };
  }
  if (msg.includes('fir') || msg.includes('police') || msg.includes('report')) {
    return {
      reply: `How to file an FIR:\n\n1. Go to any police station (Zero FIR — any station works)\n2. Demand a copy of your FIR — it is your right\n3. You can file online at cybercrime.gov.in\n4. If police refuse, approach the SP/DCP or file a complaint with NHRC\n5. Take a trusted person with you if possible\n\nShall I help you find the nearest police station?`,
      type: 'fir_guide',
    };
  }
  return {
    reply: `I'm here to help with women's safety information. You can ask me about:\n• Legal rights & laws\n• Helpline numbers\n• How to file an FIR\n• Safety tips\n• Nearby resources\n\nWhat would you like to know?`,
    type: 'general',
  };
}

module.exports = router;
