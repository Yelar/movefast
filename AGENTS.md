# AGENTS.md

## Project
- Name: Field Guidance Agent MVP
- App root: `movefast-next/`
- Runtime: Next.js App Router + TypeScript

## Mission
Build and iterate quickly on a safe, demo-ready field-assistance MVP for mobile and web.

## Core Rules
- Keep privacy-first behavior: no raw video persistence.
- Preserve guardrails in guidance logic.
- Do not add high-risk operational instructions.
- Keep API outputs JSON-stable and strict.

## Mandatory Guardrails
- Block progression when `asset_confidence < 0.65`.
- Block progression when required PPE appears missing (`confidence >= 0.6`).
- Escalate to supervisor when risk flags include `unknown_equipment` or `electrical_hazard`.
- Electrical workflow stays visual-only.

## Architecture Notes
- `app/api/*` route handlers provide backend contract.
- `lib/types.ts` is the source of truth for model contracts.
- `lib/sop-templates.ts` defines bilingual SOP content.
- `lib/mock-vision.ts` powers deterministic demo mode.
- `lib/voice-adapter.ts` exposes voice I/O adapter with browser fallback.
- Local persistence uses `localStorage`; server uses in-memory Map only.

## Dev Commands
```bash
cd movefast-next
npm install
npm run dev
npm run lint
npm run build
```

## Demo Quick Path
1. Home: choose language + scenario, create session.
2. Worker: capture still frame, analyze, follow guided steps, capture evidence.
3. Supervisor: load session and generate completion report.

## Commit Style
- Commit small and often.
- Prefix examples: `feat:`, `fix:`, `docs:`.
