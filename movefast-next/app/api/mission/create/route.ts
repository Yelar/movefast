import { NextResponse } from "next/server";

import { createMission } from "@/lib/mission-storage";
import { WorkerLanguage } from "@/lib/mission-types";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    supervisor_prompt: string;
    language: WorkerLanguage;
    site_id: string;
    worker_id: string;
  }>;

  if (!body.supervisor_prompt?.trim()) {
    return NextResponse.json({ error: "supervisor_prompt is required" }, { status: 400 });
  }

  const mission = createMission({
    supervisor_prompt: body.supervisor_prompt.trim(),
    language: body.language ?? "en",
    site_id: body.site_id,
    worker_id: body.worker_id,
  });

  return NextResponse.json({ mission });
}
