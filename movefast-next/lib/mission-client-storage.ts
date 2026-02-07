"use client";

import { MissionSession } from "@/lib/mission-types";

const MISSIONS_KEY = "realtime_missions";
const ACTIVE_MISSION_KEY = "active_mission_id";
const MISSIONS_CHANGED_EVENT = "missions:changed";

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

function readAll(): Record<string, MissionSession> {
  if (typeof window === "undefined") return {};
  const raw = localStorage.getItem(MISSIONS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, MissionSession>;
    return Object.fromEntries(
      Object.entries(parsed).map(([id, mission]) => [id, normalizeMission(mission)]),
    );
  } catch {
    return {};
  }
}

function writeAll(data: Record<string, MissionSession>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(MISSIONS_KEY, JSON.stringify(data));
}

export function saveMissionLocal(mission: MissionSession) {
  const all = readAll();
  all[mission.mission_id] = normalizeMission(mission);
  writeAll(all);
  localStorage.setItem(ACTIVE_MISSION_KEY, mission.mission_id);
  window.dispatchEvent(new Event(MISSIONS_CHANGED_EVENT));
}

export function getMissionLocal(missionId: string): MissionSession | null {
  const all = readAll();
  return all[missionId] ?? null;
}

export function getActiveMissionId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACTIVE_MISSION_KEY);
}

export function listMissionsLocal(): MissionSession[] {
  return Object.values(readAll()).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getMissionStorageSnapshot(): string {
  if (typeof window === "undefined") return "{}";
  return localStorage.getItem(MISSIONS_KEY) ?? "{}";
}

export function subscribeMissionStorage(callback: () => void) {
  if (typeof window === "undefined") return () => {};

  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === MISSIONS_KEY) callback();
  };
  const onLocalChange = () => callback();

  window.addEventListener("storage", onStorage);
  window.addEventListener(MISSIONS_CHANGED_EVENT, onLocalChange);

  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(MISSIONS_CHANGED_EVENT, onLocalChange);
  };
}
