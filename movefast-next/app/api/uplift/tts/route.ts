import { NextResponse } from "next/server";

import { upliftTextToSpeech } from "@/lib/integrations/uplift";
import { WorkerLanguage } from "@/lib/mission-types";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    text: string;
    language: WorkerLanguage;
  }>;

  if (!body.text?.trim()) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  try {
    const { audioBuffer, contentType } = await upliftTextToSpeech({
      text: body.text,
      language: body.language ?? "en",
    });

    return new Response(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "TTS failed",
      },
      { status: 500 },
    );
  }
}
