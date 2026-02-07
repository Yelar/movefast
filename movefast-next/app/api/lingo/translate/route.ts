import { NextResponse } from "next/server";

import { translateText } from "@/lib/integrations/lingo";
import { WorkerLanguage } from "@/lib/mission-types";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    text: string;
    target_language: WorkerLanguage;
  }>;

  if (!body.text?.trim()) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  const translated = await translateText({
    text: body.text,
    targetLanguage: body.target_language ?? "en",
  });

  return NextResponse.json({ translated });
}
