import { NextResponse } from "next/server";

import { ASSET_TYPES } from "@/lib/constants";
import { applyGuidance } from "@/lib/guidance";
import { selectSopByAssetType } from "@/lib/sop-templates";
import { getSession, sanitizeSessionForServer, upsertSession } from "@/lib/server-store";
import { AssetType, GuidanceUserAction, VisionAnalysis } from "@/lib/types";
import { makeId, nowIso } from "@/lib/utils";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    session_id: string;
    latest_analysis: VisionAnalysis;
    user_action: GuidanceUserAction;
    step_override?: string;
  }>;

  if (!body.session_id || !body.latest_analysis) {
    return NextResponse.json(
      { error: "session_id and latest_analysis are required" },
      { status: 400 },
    );
  }

  const session = getSession(body.session_id);
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const assetTypeCandidate = body.latest_analysis.asset_type || session.asset_type;
  const assetType: AssetType = ASSET_TYPES.includes(assetTypeCandidate as AssetType)
    ? (assetTypeCandidate as AssetType)
    : "unknown";
  const sop = selectSopByAssetType(assetType);
  const sessionWithSop = {
    ...session,
    asset_type: assetType,
    asset_confidence: body.latest_analysis.asset_confidence,
    sop_id: sop?.sop_id ?? session.sop_id,
    current_step_id: session.current_step_id ?? sop?.steps[0]?.step_id ?? null,
  };

  const { updatedSession, response, newLogs } = applyGuidance({
    session: sessionWithSop,
    analysis: body.latest_analysis,
    userAction: body.user_action ?? "next",
    stepOverride: body.step_override,
  });

  const finalSession = {
    ...updatedSession,
    logs: [
      ...updatedSession.logs,
      {
        event_id: makeId("log"),
        type: "GUIDANCE_RESPONSE",
        ts: nowIso(),
        message: {
          ar: "تم تحديث التوجيه للخطوة الحالية",
          en: "Guidance updated for current step",
        },
        payload: {
          blocked: response.blocked,
          user_action: body.user_action,
          step_id: response.step.step_id,
        },
      },
    ],
  };

  upsertSession(sanitizeSessionForServer(finalSession));

  return NextResponse.json({
    guidance: response,
    logs_added: newLogs,
    session: finalSession,
  });
}
