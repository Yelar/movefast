import { NextResponse } from "next/server";

import { analyzeFrameWithOpenRouter } from "@/lib/integrations/openrouter";
import { translateText } from "@/lib/integrations/lingo";
import { resolveMissionForRequest } from "@/lib/mission-resolver";
import { upsertMission } from "@/lib/mission-storage";
import {
  AnnotationBox,
  MissionSession,
  WalkthroughStepResponse,
} from "@/lib/mission-types";
import { makeId, nowIso } from "@/lib/utils";

function summarizeAnnotations(boxes: AnnotationBox[]): string {
  if (!boxes.length) return "No highlighted regions in current frame.";

  return boxes
    .slice(0, 4)
    .map((box, idx) => `${idx + 1}. ${box.label} (${Math.round(box.confidence * 100)}%)`)
    .join("; ");
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    mission_id: string;
    annotations: AnnotationBox[];
    keyframe?: string;
    mission_seed?: Partial<MissionSession>;
  }>;

  if (!body.mission_id) {
    return NextResponse.json({ error: "mission_id is required" }, { status: 400 });
  }

  const mission = resolveMissionForRequest(body.mission_id, body.mission_seed);
  if (!mission) {
    return NextResponse.json(
      { error: "Mission not found. Recreate mission from supervisor page." },
      { status: 404 },
    );
  }

  const annotations = body.annotations ?? [];
  const annotationSummary = summarizeAnnotations(annotations);

  const openrouter = await analyzeFrameWithOpenRouter({
    supervisorPrompt: mission.supervisor_prompt,
    annotationSummary,
    keyframeDataUrl: body.keyframe,
  });

  const instruction = await translateText({
    text: openrouter.output.objective_progress,
    targetLanguage: mission.language,
  });

  const focusTargets = openrouter.output.objects.slice(0, 3).map((obj) => obj.name);

  const response: WalkthroughStepResponse = {
    instruction,
    safety_note: await translateText({
      text: "Use visual inspection only. Do not open panels or touch live components.",
      targetLanguage: mission.language,
    }),
    focus_targets: focusTargets,
    language: mission.language,
    model: openrouter.model,
  };

  mission.turns.push({
    turn_id: makeId("turn"),
    ts: nowIso(),
    instruction: response.instruction,
    safety_note: response.safety_note,
    focus_targets: response.focus_targets,
    annotation_count: annotations.length,
  });
  mission.turns = mission.turns.slice(-80);

  mission.annotation_history.push(...annotations);
  mission.annotation_history = mission.annotation_history.slice(-300);

  if (body.keyframe?.startsWith("data:image/")) {
    mission.keyframes.push(body.keyframe);
    mission.keyframes = mission.keyframes.slice(-40);
  }

  upsertMission(mission);

  return NextResponse.json({
    step: response,
    mission_id: mission.mission_id,
    deprecated: true,
  });
}
