import { NextResponse } from "next/server";

import { translateText } from "@/lib/integrations/lingo";
import { resolveMissionForRequest } from "@/lib/mission-resolver";
import { upsertMission } from "@/lib/mission-storage";
import { MissionSession } from "@/lib/mission-types";

function detectLearningObstacles(mission: MissionSession): string[] {
  const obstacles = new Set<string>();

  if (!mission.frame_insights.length) {
    obstacles.add("No frame insights captured; worker may have skipped camera session.");
  }

  for (const insight of mission.frame_insights.slice(-20)) {
    for (const hazard of insight.hazards) {
      const normalized = hazard.toLowerCase();
      if (normalized.includes("blur") || normalized.includes("low visibility")) {
        obstacles.add("Low visual clarity in several frames.");
      }
      if (
        normalized.includes("unknown") ||
        normalized.includes("electrical") ||
        normalized.includes("hazard")
      ) {
        obstacles.add("Potential hazard flagged. Supervisor review required.");
      }
    }
  }

  for (const turn of mission.qa_history.slice(-20)) {
    const question = turn.worker_text.toLowerCase();
    if (
      question.includes("what") ||
      question.includes("how") ||
      question.includes("where") ||
      question.includes("confused")
    ) {
      obstacles.add("Worker asked clarifying questions; reinforce procedural training.");
    }
  }

  if (!obstacles.size) {
    obstacles.add("No major obstacles detected from mission telemetry.");
  }

  return [...obstacles].slice(0, 6);
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    mission_id: string;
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

  const latestObjects = mission.frame_insights
    .slice(-1)
    .flatMap((entry) => entry.objects)
    .map((obj) => obj.name)
    .slice(0, 4)
    .join(", ");

  const summaryEn = [
    `Mission completed for worker ${mission.worker_id} at site ${mission.site_id}.`,
    `Objective: ${mission.supervisor_prompt}`,
    `Frames analyzed: ${mission.frame_insights.length}.`,
    `Worker Q&A turns: ${mission.qa_history.length}.`,
    `Latest visible objects: ${latestObjects || "none"}.`,
  ].join(" ");

  const summaryLocalized = await translateText({
    text: summaryEn,
    targetLanguage: mission.language,
  });

  const obstaclesEn = detectLearningObstacles(mission);
  const obstaclesLocalized = await Promise.all(
    obstaclesEn.map((item) =>
      translateText({ text: item, targetLanguage: mission.language }),
    ),
  );

  mission.session_state = "FINISHED";
  mission.final_summary = summaryLocalized;
  mission.final_report = {
    summary: summaryLocalized,
    summary_en: summaryEn,
    obstacles: obstaclesLocalized,
    transcript: mission.qa_history,
    frame_highlights: mission.frame_insights.slice(-20),
  };

  const saved = upsertMission(mission);

  return NextResponse.json({
    summary: summaryLocalized,
    summary_en: summaryEn,
    report: mission.final_report,
    mission: saved,
  });
}
