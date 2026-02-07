import { Session } from "@/lib/types";

const SESSION_KEY = "field_guidance_sessions";
const ACTIVE_KEY = "field_guidance_active_session";

function readMap(): Record<string, Session> {
  if (typeof window === "undefined") return {};
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, Session>;
  } catch {
    return {};
  }
}

function writeMap(value: Record<string, Session>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(SESSION_KEY, JSON.stringify(value));
}

export function saveSessionLocal(session: Session) {
  const map = readMap();
  map[session.session_id] = session;
  writeMap(map);
  localStorage.setItem(ACTIVE_KEY, session.session_id);
}

export function loadSessionLocal(sessionId: string): Session | null {
  const map = readMap();
  return map[sessionId] ?? null;
}

export function loadActiveSessionId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACTIVE_KEY);
}

export function listSessionsLocal(): Session[] {
  return Object.values(readMap());
}
