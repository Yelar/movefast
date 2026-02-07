# Field Guidance Agent (Hackathon MVP)

Prompt-driven mobile/web app for supervisor-to-worker realtime field guidance.

## Workflow implemented
1. Supervisor creates a mission prompt in `/supervisor`.
2. Worker opens `/worker?mission_id=...`.
3. Worker starts camera + AI session.
4. Every 5 seconds, worker frame is sent to Qwen-VL (`qwen/qwen-2.5-vl-7b-instruct`) for visual annotation context.
5. Worker asks questions only through mic button (Uplift STT) or typed fallback.
6. AI answers only when asked, then response is spoken via Uplift TTS.
7. Worker clicks `Finish Session`; report is generated and visible in Supervisor report panel.

## What is stored
- No raw video stream is stored.
- Client: local mission cache in `localStorage`.
- Server: mission telemetry in `.data/mission-store.json`.
  - Frame insights (objects, hazards, progress)
  - Q&A transcript
  - Final summary + learning obstacles

## Integrations
- OpenRouter (LLM + vision):
  - `OPENROUTER_API_KEY`
  - Model default: `qwen/qwen-2.5-vl-7b-instruct`
- Uplift AI:
  - `UPLIFT_API_KEY`
  - STT route: `/api/uplift/stt`
  - TTS route: `/api/uplift/tts`
- Lingo.dev:
  - `LINGO_API_KEY`
  - Used for localization/translation adapter

## Environment variables
Create `movefast-next/.env`:

```bash
LINGO_API_KEY=...
UPLIFT_API_KEY=...
OPENROUTER_API_KEY=...
OPENROUTER_MODEL=qwen/qwen-2.5-vl-7b-instruct
UPLIFT_BASE_URL=https://api.upliftai.org
# optional: comma-separated host[:port] or full origins
NEXT_ALLOWED_DEV_ORIGINS=10.200.98.71:3000
```

## Run
```bash
cd movefast-next
npm install
npm run dev
```

The dev script runs HTTPS by default:
- `next dev --experimental-https --hostname 0.0.0.0 --port 3000`

Use the HTTPS URL from your terminal on phone. Camera access is blocked on plain HTTP.

## Key routes
- `POST /api/mission/create`
- `GET /api/mission/:id`
- `POST /api/walkthrough/frame` (5s periodic frame analysis)
- `POST /api/walkthrough/ask` (mic-triggered Q&A)
- `POST /api/walkthrough/finalize` (report generation)
- `POST /api/uplift/stt`
- `POST /api/uplift/tts`

## UI pages
- `/` Home dashboard (recent missions + quick links)
- `/supervisor` Mission creation + report review
- `/worker` Camera, CV overlays, mic Q&A, finish session
- `/demo` Legacy helper page

## Notes for demo
- Start with supervisor prompt: “Your objective is to inspect area and write concise report.”
- In worker page, click:
  1. `Start Camera`
  2. `Start AI Session`
  3. `Mic ON` ask question, then `Mic OFF`
  4. `Finish Session`
- Return to supervisor and review:
  - localized summary
  - transcript
  - frame highlights
  - learning obstacles

## Validation
```bash
npm run lint
npm run build
```
