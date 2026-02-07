# Field Guidance AI (Hackathon MVP)

Prompt-driven field guidance app built with Next.js for mobile + web.

## What it does now
- Supervisor writes a mission prompt (what worker must do).
- Worker opens camera and gets realtime walkthrough instructions.
- Browser CV highlights salient regions and overlays annotation boxes live on screen.
- Annotation metadata + mission context + transcript are sent to AI step generator.
- AI walkthrough uses OpenRouter with `qwen/qwen-2.5-vl-7b-instruct` as the primary brain.
- Speech flow uses Uplift endpoints:
  - STT: worker voice recording -> `/api/uplift/stt`
  - TTS: generated guidance/summary -> `/api/uplift/tts`
- Localization uses Lingo.dev adapter for multilingual output.

## Sponsor integrations
- Uplift AI: STT/TTS proxied through server routes.
- Lingo.dev: translation adapter (`LingoDotDevEngine`) used for instruction localization.

## Language support
- English (`en`)
- Arabic (`ar`)
- Hindi (`hi`)
- Urdu (`ur`)
- Tagalog (`tl`)

## Environment variables
Create `.env` in `movefast-next/`:

```bash
LINGO_API_KEY=...
UPLIFT_API_KEY=...
OPENROUTER_API_KEY=...
OPENROUTER_MODEL=qwen/qwen-2.5-vl-7b-instruct
UPLIFT_BASE_URL=https://api.upliftai.org
# Optional (for LAN dev warning cleanup)
NEXT_ALLOWED_DEV_ORIGINS=10.200.98.71
```

## Run
```bash
cd movefast-next
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For phone camera testing (HTTPS required by mobile browsers):

```bash
npm run dev:https
```

## Main flow
1. Go to `/supervisor`.
2. Enter mission prompt + language.
3. Create mission and open `/worker`.
4. Start camera and start walkthrough (initial AI guidance once).
5. Observe live CV boxes + AI instruction updates.
6. Use `Mic ON`/`Mic OFF` to ask a question, then AI answers via Uplift voice.
7. Finalize mission -> localized summary spoken via Uplift TTS.

## Key routes
- `POST /api/mission/create`
- `GET /api/mission/:id`
- `POST /api/walkthrough/step`
- `POST /api/walkthrough/finalize`
- `POST /api/uplift/stt`
- `POST /api/uplift/tts`
- `POST /api/lingo/translate`

## Important notes
- Realtime CV annotations are browser-side and deterministic (no external CV model required).
- Mission data is stored in localStorage (client) and persisted to `.data/mission-store.json` on server.
- For production, replace in-memory storage with durable storage and add auth.
- Uplift STT endpoint capability can vary by language; app uses best-effort language normalization.
- Worker guidance no longer auto-refreshes every 5 seconds; it responds to startup and worker interaction.

## QA
```bash
npm run lint
npm run build
```
