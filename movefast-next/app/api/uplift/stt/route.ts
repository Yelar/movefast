import { NextResponse } from "next/server";

import { upliftSpeechToText } from "@/lib/integrations/uplift";
import { WorkerLanguage } from "@/lib/mission-types";

export async function POST(req: Request) {
  const form = await req.formData();
  const audio = form.get("audio");
  const language = (form.get("language") as WorkerLanguage | null) ?? "en";

  if (!(audio instanceof File)) {
    return NextResponse.json({ error: "audio file is required" }, { status: 400 });
  }

  try {
    const transcript = await upliftSpeechToText({
      audioFile: audio,
      language,
    });

    return NextResponse.json({
      transcript,
      language,
      provider: "uplift",
      note:
        language === "ur"
          ? undefined
          : "Uplift STT endpoint is currently normalized to supported language mode.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "STT failed",
      },
      { status: 500 },
    );
  }
}
