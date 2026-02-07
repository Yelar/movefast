import { ReportOutput, Session } from "@/lib/types";

type ServerStore = {
  sessions: Map<string, Session>;
  reports: Map<string, ReportOutput>;
};

declare global {
  // eslint-disable-next-line no-var
  var __FIELD_GUIDANCE_STORE__: ServerStore | undefined;
}

const store: ServerStore =
  globalThis.__FIELD_GUIDANCE_STORE__ ?? {
    sessions: new Map<string, Session>(),
    reports: new Map<string, ReportOutput>(),
  };

globalThis.__FIELD_GUIDANCE_STORE__ = store;

export function getSession(sessionId: string) {
  return store.sessions.get(sessionId) ?? null;
}

export function upsertSession(session: Session) {
  store.sessions.set(session.session_id, session);
  return session;
}

export function saveReport(report: ReportOutput) {
  store.reports.set(report.session_id, report);
  return report;
}

export function getReport(sessionId: string) {
  return store.reports.get(sessionId) ?? null;
}

export function sanitizeSessionForServer(session: Session): Session {
  return {
    ...session,
    evidence: session.evidence.map((item) => ({
      ...item,
      data_url: "",
    })),
  };
}
