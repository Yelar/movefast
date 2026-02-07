import { NextResponse } from "next/server";

import { analyzeFrameWithOpenRouter } from "@/lib/integrations/openrouter";
import { translateText } from "@/lib/integrations/lingo";
import { resolveMissionForRequest } from "@/lib/mission-resolver";
import { upsertMission } from "@/lib/mission-storage";
import { AnnotationBox, FrameInsight, MissionSession } from "@/lib/mission-types";
import { makeId, nowIso } from "@/lib/utils";

function summarizeAnnotations(boxes: AnnotationBox[]): string {
  if (!boxes.length) return "No highlighted regions in current frame.";

  const top = [...boxes]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((box, idx) => {
      const [x, y, w, h] = box.bbox;
      return `#${idx + 1} ${box.label} x=${x.toFixed(2)} y=${y.toFixed(2)} w=${w.toFixed(2)} h=${h.toFixed(2)} conf=${box.confidence.toFixed(2)}`;
    })
    .join("; ");

  return `${boxes.length} highlighted regions. ${top}`;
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

  const progressLocalized = await translateText({
    text: openrouter.output.objective_progress,
    targetLanguage: mission.language,
  });

  const localizedHazards = await Promise.all(
    openrouter.output.hazards.map((hazard) =>
      translateText({ text: hazard, targetLanguage: mission.language }),
    ),
  );

  const insight: FrameInsight = {
    insight_id: makeId("insight"),
    ts: nowIso(),
    objects: openrouter.output.objects,
    hazards: localizedHazards,
    objective_progress: progressLocalized,
    annotation_summary: openrouter.output.annotation_summary,
    model: openrouter.model,
  };

  mission.session_state = "ACTIVE";
  mission.annotation_history.push(...annotations);
  mission.frame_insights.push(insight);

  if (body.keyframe?.startsWith("data:image/")) {
    mission.keyframes.push(body.keyframe);
  }

  mission.frame_insights = mission.frame_insights.slice(-90);
  mission.annotation_history = mission.annotation_history.slice(-300);
  mission.keyframes = mission.keyframes.slice(-40);

  const saved = upsertMission(mission);

  return NextResponse.json({
    insight,
    mission: saved,
    overlay_labels: insight.objects.map((obj) => `${obj.name} (${Math.round(obj.confidence * 100)}%)`),
  });
}
