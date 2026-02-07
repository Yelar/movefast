# AGENTS.md

## Project mode
- This repo runs a hackathon MVP focused on supervisor-driven worker walkthroughs.
- App root: `movefast-next/`

## Product direction
- Supervisor creates mission prompt.
- Worker runs AI session with camera + mic controls.
- CV overlays run continuously on camera feed.
- Every 5 seconds, keyframe + annotations are sent to Qwen-VL for frame insights.
- AI answers only when worker asks through mic/text.
- Finalized mission generates supervisor report with transcript + learning obstacles.

## Engineering priorities
- Keep demo flow stable and visual-first.
- Keep latency low in frame analysis loop.
- Keep on-screen annotations clear and readable.
- Prevent repeated TTS loops; voice only on intentional interactions.
- Maintain explicit safety wording (visual inspection only).

## Integrations
- `OPENROUTER_API_KEY` required for Qwen-VL walkthrough brain.
- `UPLIFT_API_KEY` required for STT/TTS routes.
- `LINGO_API_KEY` required for translation route.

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
2. `/worker` -> start camera + start AI session.
3. Observe 5s frame insights + object annotations.
4. Use Mic ON/OFF to ask question; receive spoken AI answer via Uplift.
5. Finish session and review report in `/supervisor`.
