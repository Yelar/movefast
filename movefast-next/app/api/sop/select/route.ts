import { NextResponse } from "next/server";

import { selectSopByAssetType } from "@/lib/sop-templates";
import { getSession, sanitizeSessionForServer, upsertSession } from "@/lib/server-store";
import { AssetType } from "@/lib/types";
import { makeId, nowIso } from "@/lib/utils";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    session_id: string;
    asset_type: AssetType;
  }>;

  if (!body.session_id) {
    return NextResponse.json({ error: "session_id is required" }, { status: 400 });
  }

  const session = getSession(body.session_id);
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const assetType = body.asset_type ?? session.asset_type;
  const sop = selectSopByAssetType(assetType);

  const updated = {
    ...session,
    asset_type: assetType,
    sop_id: sop?.sop_id ?? null,
    current_step_id: sop?.steps[0]?.step_id ?? null,
    logs: [
      ...session.logs,
      {
        event_id: makeId("log"),
        type: "SOP_SELECTED",
        ts: nowIso(),
        message: {
          ar: "تم اختيار إجراء التشغيل القياسي",
          en: "SOP selected",
        },
        payload: {
          sop_id: sop?.sop_id ?? null,
          asset_type: assetType,
        },
      },
    ],
  };

  upsertSession(sanitizeSessionForServer(updated));

  return NextResponse.json({ sop, session: updated });
}
