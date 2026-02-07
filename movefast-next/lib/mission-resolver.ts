import { getMission, upsertMission } from "@/lib/mission-storage";
import { MissionSession } from "@/lib/mission-types";
import { nowIso } from "@/lib/utils";

export function resolveMissionForRequest(
  missionId: string,
  missionSeed?: Partial<MissionSession>,
): MissionSession | null {
  let mission = getMission(missionId);

  if (!mission && missionSeed?.mission_id === missionId) {
    mission = upsertMission({
      mission_id: missionSeed.mission_id,
      supervisor_prompt:
        missionSeed.supervisor_prompt ??
        "Perform mission with safe visual inspection.",
      language: missionSeed.language ?? "en",
      site_id: missionSeed.site_id ?? "SITE-001",
      worker_id: missionSeed.worker_id ?? "WORKER-001",
      created_at: missionSeed.created_at ?? nowIso(),
      updated_at: nowIso(),
      session_state: missionSeed.session_state ?? "CREATED",
      turns: missionSeed.turns ?? [],
      frame_insights: missionSeed.frame_insights ?? [],
      qa_history: missionSeed.qa_history ?? [],
      annotation_history: missionSeed.annotation_history ?? [],
      keyframes: missionSeed.keyframes ?? [],
      final_summary: missionSeed.final_summary,
      final_report: missionSeed.final_report,
    });
  }

  return mission;
}
