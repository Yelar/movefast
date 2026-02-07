import fs from "node:fs";
import path from "node:path";

import { MissionSession } from "@/lib/mission-types";
import { makeId, nowIso } from "@/lib/utils";

type MissionStore = {
  missions: Map<string, MissionSession>;
  loaded: boolean;
};

declare global {
  var __MISSION_STORE__: MissionStore | undefined;
}

const STORE_DIR = path.join(process.cwd(), ".data");
const STORE_FILE = path.join(STORE_DIR, "mission-store.json");

const store: MissionStore =
  globalThis.__MISSION_STORE__ ?? {
    missions: new Map<string, MissionSession>(),
    loaded: false,
  };

globalThis.__MISSION_STORE__ = store;

function normalizeMission(mission: MissionSession): MissionSession {
  return {
    ...mission,
    session_state: mission.session_state ?? "CREATED",
    turns: mission.turns ?? [],
    frame_insights: mission.frame_insights ?? [],
    qa_history: mission.qa_history ?? [],
    annotation_history: mission.annotation_history ?? [],
    keyframes: mission.keyframes ?? [],
  };
}

function loadStoreFromDisk() {
  if (store.loaded) return;
  store.loaded = true;

  try {
    if (!fs.existsSync(STORE_FILE)) return;
    const raw = fs.readFileSync(STORE_FILE, "utf8");
    if (!raw.trim()) return;
    const parsed = JSON.parse(raw) as Record<string, MissionSession>;
    for (const mission of Object.values(parsed)) {
      store.missions.set(mission.mission_id, normalizeMission(mission));
    }
  } catch {
    // ignore and continue with in-memory empty store
  }
}

function persistStoreToDisk() {
  try {
    fs.mkdirSync(STORE_DIR, { recursive: true });
    const serializable = Object.fromEntries(store.missions.entries());
    fs.writeFileSync(STORE_FILE, JSON.stringify(serializable), "utf8");
  } catch {
    // best-effort persistence for dev/hackathon runtime
  }
}

export function createMission(input: {
  supervisor_prompt: string;
  language: MissionSession["language"];
  site_id?: string;
  worker_id?: string;
}) {
  loadStoreFromDisk();

  const ts = nowIso();
  const mission: MissionSession = {
    mission_id: makeId("mission"),
    supervisor_prompt: input.supervisor_prompt,
    language: input.language,
    site_id: input.site_id ?? "SITE-001",
    worker_id: input.worker_id ?? "WORKER-001",
    created_at: ts,
    updated_at: ts,
    session_state: "CREATED",
    turns: [],
    frame_insights: [],
    qa_history: [],
    annotation_history: [],
    keyframes: [],
  };
  store.missions.set(mission.mission_id, mission);
  persistStoreToDisk();
  return mission;
}

export function getMission(missionId: string): MissionSession | null {
  loadStoreFromDisk();
  const mission = store.missions.get(missionId);
  return mission ? normalizeMission(mission) : null;
}

export function upsertMission(mission: MissionSession): MissionSession {
  loadStoreFromDisk();
  const normalized = normalizeMission({
    ...mission,
    updated_at: nowIso(),
  });
  store.missions.set(mission.mission_id, normalized);
  persistStoreToDisk();
  return normalized;
}
