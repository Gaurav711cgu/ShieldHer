# 🛡️ ShieldHer — AI-Powered Women's Safety Ecosystem

> *"Because safety shouldn't be reactive."*

**Devcation Delhi 2026 | Hack 'N' Solve Track**

ShieldHer is a full-stack, AI-driven safety platform that detects threats before they escalate, connects women to help instantly, and gives families real-time peace of mind.

---

## 📦 Project Structure

```
shieldher/
├── backend/        → Node.js + Express REST API + WebSockets
├── ml-api/         → FastAPI Python — Whisper + BERT AI models
├── mobile/         → React Native (Expo) iOS/Android app
├── dashboard/      → React.js Guardian web dashboard
└── docs/           → Architecture diagrams, PPT assets
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Python 3.10+
- MongoDB Atlas account (free tier)
- Firebase project
- Twilio account (trial is fine)
- Google Maps API key

### 1. Clone & setup env files
```bash
git clone https://github.com/YOUR_USERNAME/shieldher.git
cd shieldher
cp backend/.env.example backend/.env
cp ml-api/.env.example ml-api/.env
cp dashboard/.env.example dashboard/.env
# Fill in your API keys in each .env file
```

### 2. Start Backend
```bash
cd backend
npm install
npm run dev        # runs on http://localhost:5000
```

### 3. Start ML API
```bash
cd ml-api
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 4. Start Dashboard
```bash
cd dashboard
npm install
npm run dev        # runs on http://localhost:3000
```

### 5. Start Mobile App
```bash
cd mobile
npm install
npx expo start
# Scan QR with Expo Go app on your phone
```

---

## ✨ Features

| Feature | Description | Tech |
|---|---|---|
| 🔴 One-tap SOS | Broadcasts live location + SMS to all guardians | WebSocket + Twilio |
| 🎙️ Passive audio monitor | AI detects distress keywords/tone in background | Whisper + classifier |
| 📍 Live location sharing | Real-time map for guardians | Firebase Realtime DB |
| 🗺️ Safety heatmap | Crowdsourced incident map | MongoDB GeoJSON |
| 🛣️ Safe route suggester | Avoids crime hotspots | Google Maps API |
| 📞 Fake call trigger | Shake gesture → realistic fake call screen | React Native |
| 🤖 Legal AI chatbot | Know your rights, nearest helplines | BERT + FastAPI |
| 📵 Offline SOS | SMS blast even without internet | Twilio SMS |

---

## 🏗️ Architecture

```
Mobile App (React Native)
        │
        ▼
Backend API (Node.js/Express) ◄──► Firebase Realtime DB (live location)
        │                                    │
        ├──► MongoDB Atlas (users/incidents) │
        ├──► Redis (SOS sessions)            │
        ├──► Twilio (SMS/calls)              │
        └──► ML API (FastAPI)         Guardian Dashboard (React.js)
                  │                          │
                  ├── Whisper model          └──► Google Maps
                  ├── BERT classifier
                  └── Legal chatbot
```

---

## 📊 Tech Stack

- **Mobile**: React Native (Expo), TypeScript
- **Backend**: Node.js, Express, Socket.IO, JWT
- **ML**: FastAPI, Python, HuggingFace Transformers, OpenAI Whisper
- **Database**: MongoDB Atlas, Firebase Realtime DB, Redis
- **APIs**: Google Maps, Twilio, Firebase Auth
- **Dashboard**: React.js, Tailwind CSS, Leaflet.js

---

## 👥 Team

Built for Devcation Delhi 2026 — Hack 'N' Solve Track
