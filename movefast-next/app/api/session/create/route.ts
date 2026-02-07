import { NextResponse } from "next/server";

import { selectSopByAssetType } from "@/lib/sop-templates";
import { sanitizeSessionForServer, upsertSession } from "@/lib/server-store";
import { Language, Session } from "@/lib/types";
import { makeId, nowIso } from "@/lib/utils";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    site_id: string;
    worker_id: string;
    language: Language;
    asset_type: Session["asset_type"];
  }>;

  const language: Language = body.language === "ar" ? "ar" : "en";
  const assetType = body.asset_type ?? "unknown";
  const sop = selectSopByAssetType(assetType);

  const session: Session = {
    session_id: makeId("session"),
    site_id: body.site_id ?? "SITE-001",
    worker_id: body.worker_id ?? "WORKER-001",
    language,
    asset_type: assetType,
    asset_confidence: 0,
    sop_id: sop?.sop_id ?? null,
    current_step_id: sop?.steps[0]?.step_id ?? null,
    steps: [],
    evidence: [],
    logs: [
      {
        event_id: makeId("log"),
        type: "SESSION_CREATED",
        ts: nowIso(),
        message: {
          ar: "تم إنشاء الجلسة بنجاح",
          en: "Session created successfully",
        },
        payload: {
          privacy: "No raw video storage",
        },
      },
    ],
  };

  upsertSession(sanitizeSessionForServer(session));

  return NextResponse.json({ session });
}
