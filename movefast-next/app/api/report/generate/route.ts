import { NextResponse } from "next/server";

import { getSession, saveReport } from "@/lib/server-store";
import { ReportOutput, Session } from "@/lib/types";
import { nowIso } from "@/lib/utils";

function makeSummary(session: Session): { ar: string; en: string } {
  const completed = session.steps.filter((step) => step.result === "DONE").length;
  const blocked = session.steps.filter((step) => step.result === "BLOCKED").length;
  const asset = session.asset_type;

  return {
    ar: `تم إنهاء ${completed} خطوات للأصل ${asset}. تم حظر ${blocked} خطوات بسبب قيود السلامة أو الثقة.`,
    en: `Completed ${completed} steps for asset ${asset}. ${blocked} steps were blocked due to safety/confidence guardrails.`,
  };
}

function gatherRiskFlags(session: Session): string[] {
  const flags = new Set<string>();
  for (const log of session.logs) {
    if (log.type === "ESCALATE_SUPERVISOR") flags.add("escalate_supervisor");
    if (log.type === "LOW_CONFIDENCE") flags.add("low_confidence");
    if (log.type === "PPE_MISSING") flags.add("ppe_missing");
  }
  return [...flags];
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    session_id: string;
    client_session: Session;
  }>;

  const session = body.client_session ?? (body.session_id ? getSession(body.session_id) : null);

  if (!session) {
    return NextResponse.json(
      { error: "session_id or client_session is required" },
      { status: 400 },
    );
  }

  const riskFlags = gatherRiskFlags(session);

  const issues = [
    ...session.steps
      .filter((step) => step.result === "BLOCKED")
      .map((step) => `${step.step_id}: ${step.notes ?? "blocked"}`),
    ...riskFlags,
  ];

  const report: ReportOutput = {
    session_id: session.session_id,
    generated_at: nowIso(),
    summary: makeSummary(session),
    issues,
    risk_flags: riskFlags,
    steps_completed: session.steps.map((step) => ({
      step_id: step.step_id,
      result: step.result,
      suggested_at: step.suggested_at,
      confirmed_at: step.confirmed_at,
      notes: step.notes,
    })),
    evidence_count: session.evidence.length,
  };

  saveReport(report);

  return NextResponse.json({ report });
}
