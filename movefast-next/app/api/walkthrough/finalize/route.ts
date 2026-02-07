import { NextResponse } from "next/server";

import { translateText } from "@/lib/integrations/lingo";
import { getMission, upsertMission } from "@/lib/mission-storage";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{ mission_id: string }>;

  if (!body.mission_id) {
    return NextResponse.json({ error: "mission_id is required" }, { status: 400 });
  }

  const mission = getMission(body.mission_id);
  if (!mission) {
    return NextResponse.json({ error: "Mission not found" }, { status: 404 });
  }

  const summaryEn = [
    `Mission completed for worker ${mission.worker_id} at ${mission.site_id}.`,
    `Supervisor objective: ${mission.supervisor_prompt}`,
    `Total guidance turns: ${mission.turns.length}.`,
    `Total annotations captured: ${mission.annotation_history.length}.`,
    `Keyframes stored for review: ${mission.keyframes.length}.`,
  ].join(" ");

  const summaryLocalized = await translateText({
    text: summaryEn,
    targetLanguage: mission.language,
  });

  mission.final_summary = summaryLocalized;
  upsertMission(mission);

  return NextResponse.json({
    summary: summaryLocalized,
    summary_en: summaryEn,
    mission,
  });
}
