# AGENTS.md

## Project mode
- This repo runs a hackathon MVP focused on prompt-driven worker walkthroughs.
- App root: `movefast-next/`

## Current product direction
- Supervisor creates a mission by prompt.
- Worker camera runs realtime annotations.
- AI generates step-by-step instructions from mission + annotations + transcript.
- STT and TTS are routed through Uplift endpoints.
- Localization is handled through Lingo adapter.

## Engineering priorities
- Keep demo flow stable and visual-first.
- Keep latency low for step refresh loop.
- Maintain clear on-screen annotations.
- Avoid risky guidance and keep safety wording explicit.

## Integrations
- `UPLIFT_API_KEY` required for STT/TTS routes.
- `LINGO_API_KEY` required for translation route.
- `GROQ_API_KEY` optional for better AI generation (fallback exists).

## Commands
```bash
cd movefast-next
npm install
npm run dev
npm run lint
npm run build
```

## Demo path
1. `/supervisor` -> create mission.
2. `/worker` -> start camera + walkthrough.
3. Record voice, get STT, continue guidance.
4. Finalize mission and play spoken summary.
