import { NextResponse } from "next/server";

import { translateText } from "@/lib/integrations/lingo";
import { getMission, upsertMission } from "@/lib/mission-storage";
import { MissionSession } from "@/lib/mission-types";
import { nowIso } from "@/lib/utils";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    mission_id: string;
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
