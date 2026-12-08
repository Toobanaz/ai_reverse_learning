# AI Reverse Learning

**[Try the live demo](https://ai-reverse-learning.onrender.com/)**. No installation required. The first visit may take about a minute if Render has gone to sleep.

Practice with an AI audience at Beginner, Intermediate, or Expert level.

- **Explain Mode:** Teach a topic in your own words. The AI asks follow-up questions to test your understanding and help you explain it more clearly.
- **Presentation Mode:** Rehearse a talk and get feedback on clarity, structure, and delivery. Use the app's mic for estimated speaking pace, pauses, pitch, and energy. Turn on the camera for estimated posture, gestures, head movement, and camera-facing alignment. Camera-facing alignment is not an eye-contact measurement.

## Browser Requirements

- Typing and AI feedback work without a microphone or camera.
- Voice input requires a browser with **on-device Web Speech recognition**, a supported language pack, and microphone permission. If unavailable, type your message. There is no cloud speech fallback. Use the app's mic button, not keyboard dictation, to collect delivery metrics.
- Body tracking requires camera permission and a browser that can run MediaPipe's WebAssembly and WebGL runtime. Use HTTPS or localhost and keep your face and shoulders in frame.
- Audio and camera frames stay on your device. When you send a message, the app sends the text and available numeric delivery estimates for AI coaching.

## Local Development

The setup below applies to the current app on the [`codex/render-deployment` branch](https://github.com/Toobanaz/ai_reverse_learning/tree/codex/render-deployment). Switch to that branch before running these steps.

**Prerequisites:** Node.js 22 with npm, Python 3.11 recommended (matching Render), and a Gemini API key for AI feedback. SQLite is used locally by default. Neon, FFmpeg, Whisper, and a separate OpenAI key are not required for this setup.

From the repository root, in PowerShell:

```powershell
Copy-Item .env.example .env
python -m pip install -r requirements-render.txt
npm ci
```

Set `GEMINI_API_KEY` and a private `JWT_SECRET` in `.env`. Leave `DATABASE_URL` blank to use SQLite. Flask checks the ignored `.env.local` before `.env` and does not override variables already set by the host.

Start Flask with the legacy server camera disabled. The frontend uses the browser camera instead:

```powershell
$env:ENABLE_SERVER_CAMERA = "0"
python app.py
```

In a second terminal, run `npm run dev` and open `http://localhost:8080`. The dev frontend calls Flask at `http://localhost:5000`.

## Deploy on Render

The Docker build serves React and Flask from one HTTPS URL. Render Free runs the web service and Neon Free Postgres persists accounts and saved chats.

1. Create a Neon Free project and copy its Postgres connection string with TLS enabled.
2. Create a Render Blueprint from the branch containing `render.yaml`. Confirm it uses a **Free** web service with **no disk**.
3. Set `DATABASE_URL` and `GEMINI_API_KEY` in Render, not in GitHub. Render generates `JWT_SECRET`.
4. Check `/healthz`, then test sign-up, both modes, saved sessions, on-device transcription, and camera tracking.

Flask creates the database tables on startup; it does not import local SQLite data. Render and Neon can sleep when idle. Gemini API quotas are separate from hosting.
