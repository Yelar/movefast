import { NextResponse } from "next/server";

import { generateWalkthroughWithOpenRouter } from "@/lib/integrations/openrouter";
import { translateText } from "@/lib/integrations/lingo";
import { getMission, upsertMission } from "@/lib/mission-storage";
import {
  AnnotationBox,
  MissionSession,
  WalkthroughStepResponse,
} from "@/lib/mission-types";
import { makeId, nowIso } from "@/lib/utils";

function summarizeAnnotations(boxes: AnnotationBox[]): string {
  if (!boxes.length) return "No highlighted regions in current frame.";

  const top = [...boxes]
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((b, idx) => {
      const [x, y, w, h] = b.bbox;
      const cx = x + w / 2;
      const cy = y + h / 2;
      return `#${idx + 1} ${b.label} center=(${cx.toFixed(2)},${cy.toFixed(2)}) size=${(w * h).toFixed(3)} score=${b.score.toFixed(1)} conf=${b.confidence.toFixed(2)}`;
    })
    .join("; ");

  return `${boxes.length} regions highlighted. ${top}`;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    mission_id: string;
    transcript: string;
    annotations: AnnotationBox[];
    keyframe?: string;
    mission_seed?: Partial<MissionSession>;
  }>;

  if (!body.mission_id) {
    return NextResponse.json({ error: "mission_id is required" }, { status: 400 });
  }

  let mission = getMission(body.mission_id);
  if (!mission && body.mission_seed?.mission_id === body.mission_id) {
    mission = upsertMission({
      mission_id: body.mission_seed.mission_id,
      supervisor_prompt:
        body.mission_seed.supervisor_prompt ??
        "Perform mission with safe visual inspection.",
      language: body.mission_seed.language ?? "en",
      site_id: body.mission_seed.site_id ?? "SITE-001",
      worker_id: body.mission_seed.worker_id ?? "WORKER-001",
      created_at: body.mission_seed.created_at ?? nowIso(),
      updated_at: nowIso(),
      turns: body.mission_seed.turns ?? [],
      annotation_history: body.mission_seed.annotation_history ?? [],
      keyframes: body.mission_seed.keyframes ?? [],
      final_summary: body.mission_seed.final_summary,
    });
  }
  if (!mission) {
    return NextResponse.json(
      { error: "Mission not found. Recreate mission from supervisor page." },
      { status: 404 },
    );
  }

  const annotations = body.annotations ?? [];
  const annotationSummary = summarizeAnnotations(annotations);
  const previousInstruction = mission.turns[mission.turns.length - 1]?.instruction;

  const openrouter = await generateWalkthroughWithOpenRouter({
    supervisorPrompt: mission.supervisor_prompt,
    transcript: body.transcript ?? "",
    annotationSummary,
    previousInstruction,
    recentTurns: mission.turns.map((turn) => ({
      instruction: turn.instruction,
      transcript: turn.transcript,
    })),
    keyframeDataUrl: body.keyframe,
  });

  const instruction = await translateText({
    text: openrouter.output.instruction_en,
    targetLanguage: mission.language,
  });
  const safetyNote = await translateText({
    text: openrouter.output.safety_note_en,
    targetLanguage: mission.language,
  });

  const translatedFocusTargets = await Promise.all(
    openrouter.output.focus_targets.map((target) =>
      translateText({ text: target, targetLanguage: mission.language }),
    ),
  );

  const response: WalkthroughStepResponse = {
    instruction,
    safety_note: safetyNote,
    focus_targets: translatedFocusTargets,
    language: mission.language,
    model: openrouter.model,
  };

  mission.turns.push({
    turn_id: makeId("turn"),
    ts: nowIso(),
    instruction,
    safety_note: safetyNote,
    focus_targets: translatedFocusTargets,
    transcript: body.transcript,
    annotation_count: annotations.length,
  });

  mission.annotation_history.push(...annotations);
  if (body.keyframe) {
    mission.keyframes.push(body.keyframe);
    mission.keyframes = mission.keyframes.slice(-20);
  }

  upsertMission(mission);

  return NextResponse.json({ step: response, mission_id: mission.mission_id });
}
