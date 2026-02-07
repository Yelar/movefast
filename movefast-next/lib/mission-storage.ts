import { MissionSession } from "@/lib/mission-types";
import { makeId, nowIso } from "@/lib/utils";

type MissionStore = {
  missions: Map<string, MissionSession>;
};

declare global {
  var __MISSION_STORE__: MissionStore | undefined;
}

const store: MissionStore =
  globalThis.__MISSION_STORE__ ?? {
    missions: new Map<string, MissionSession>(),
  };

globalThis.__MISSION_STORE__ = store;

export function createMission(input: {
  supervisor_prompt: string;
  language: MissionSession["language"];
  site_id?: string;
  worker_id?: string;
}) {
  const ts = nowIso();
  const mission: MissionSession = {
    mission_id: makeId("mission"),
    supervisor_prompt: input.supervisor_prompt,
    language: input.language,
    site_id: input.site_id ?? "SITE-001",
    worker_id: input.worker_id ?? "WORKER-001",
    created_at: ts,
    updated_at: ts,
    turns: [],
    annotation_history: [],
    keyframes: [],
  };
  store.missions.set(mission.mission_id, mission);
  return mission;
}

export function getMission(missionId: string): MissionSession | null {
  return store.missions.get(missionId) ?? null;
}

export function upsertMission(mission: MissionSession): MissionSession {
  mission.updated_at = nowIso();
  store.missions.set(mission.mission_id, mission);
  return mission;
}
