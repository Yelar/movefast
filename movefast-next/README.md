# Field Guidance Agent MVP (Next.js)

Phone-camera field assistant MVP for UAE government physical work. Runs on mobile web and desktop web with mocked vision analysis and strict safety guardrails.

## Stack
- Next.js App Router + TypeScript
- Tailwind CSS v4
- Browser `getUserMedia` for live camera preview and still capture
- Route Handlers under `app/api/*`
- Local persistence: `localStorage`
- Server-side convenience storage: in-memory `Map`

## Implemented Pages
- `/` Home: language selection, demo scenario selection, start session
- `/worker` Worker flow: camera preview, still capture, mock vision analysis, SOP guidance, voice commands, evidence capture
- `/supervisor` Supervisor view: load session, timeline/logs, evidence thumbnails, generate report
- `/demo` Demo helper: simulate scenario outputs and set active scenario

## Implemented API Routes
- `POST /api/session/create`
- `GET /api/session/:id`
- `POST /api/vision/analyze`
- `POST /api/sop/select`
- `POST /api/guidance/next`
- `POST /api/report/generate`

## Core Behavior
- Privacy-first: no raw video storage
- Client stores still frames (`data_url`) locally for evidence
- Server stores only sanitized sessions (no evidence image data) + report outputs
- Guardrails:
  - block if `asset_confidence < 0.65`
  - block if required PPE appears missing (`confidence >= 0.6`)
  - block + escalate on `unknown_equipment` or `electrical_hazard`
  - no risky instructions (visual-only SOP for electrical panel)

## Sponsor-Compatible Adapters
- Uplift AI adapter interface: `lib/voice-adapter.ts`
  - `speak(text, lang)`
  - `listen(lang)`
  - fallback uses browser Web Speech API
- Lingo-ready localization interface: `lib/i18n.ts`
  - `t(key, lang)` dictionary
  - RTL layout support for Arabic

## Data Models
Implemented exactly in `lib/types.ts`:
- Session
- VisionAnalysis
- SOP
- StepEvent
- EvidenceItem
- LogEvent

## SOP Templates
Provided in `lib/sop-templates.ts`:
1. Water meter reading & seal check
2. Fire extinguisher inspection
3. Electrical panel visual inspection (visual-only, no risky actions)

## Mock Vision Scenarios
Provided in `lib/mock-vision.ts`:
- `water_meter_good`
- `water_meter_missing_seal`
- `extinguisher_low_confidence`
- `fire_extinguisher_good`
- `electrical_panel_hazard`
- `electrical_panel_good`

## Run
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

## Demo Flow (2-3 min)
1. Open `/`.
2. Select language and scenario (`extinguisher_low_confidence` shows block behavior).
3. Start session and enter `/worker`.
4. Start camera, capture still frame, run actions (`next`, `done`, `retake`).
5. Observe guardrail responses and step guidance.
6. Add evidence photo.
7. Open `/supervisor`, load active session, generate report JSON.

## Quality Checks
```bash
npm run lint
npm run build
```

## Project Layout (key)
```text
app/
  api/
    guidance/next/route.ts
    report/generate/route.ts
    session/create/route.ts
    session/[id]/route.ts
    sop/select/route.ts
    vision/analyze/route.ts
  demo/page.tsx
  supervisor/page.tsx
  worker/page.tsx
  layout.tsx
  page.tsx
lib/
  client-storage.ts
  constants.ts
  guidance.ts
  i18n.ts
  mock-vision.ts
  server-store.ts
  sop-templates.ts
  types.ts
  utils.ts
  voice-adapter.ts
components/
  GuardrailsPanel.tsx
  NavLinks.tsx
```
