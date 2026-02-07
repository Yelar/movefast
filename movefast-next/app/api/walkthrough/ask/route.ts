import { NextResponse } from "next/server";

import { answerQuestionWithOpenRouter } from "@/lib/integrations/openrouter";
import { translateText } from "@/lib/integrations/lingo";
import { resolveMissionForRequest } from "@/lib/mission-resolver";
import { upsertMission } from "@/lib/mission-storage";
import { MissionSession, QATurn } from "@/lib/mission-types";
import { makeId, nowIso } from "@/lib/utils";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    mission_id: string;
    worker_question: string;
    keyframe?: string;
    mission_seed?: Partial<MissionSession>;
  }>;

  if (!body.mission_id) {
    return NextResponse.json({ error: "mission_id is required" }, { status: 400 });
  }
  if (!body.worker_question?.trim()) {
    return NextResponse.json({ error: "worker_question is required" }, { status: 400 });
  }

  const mission = resolveMissionForRequest(body.mission_id, body.mission_seed);
  if (!mission) {
    return NextResponse.json(
      { error: "Mission not found. Recreate mission from supervisor page." },
      { status: 404 },
    );
  }

  const latestInsight = mission.frame_insights[mission.frame_insights.length - 1];

  const openrouter = await answerQuestionWithOpenRouter({
    supervisorPrompt: mission.supervisor_prompt,
    workerQuestion: body.worker_question,
    latestFrameSummary: latestInsight?.annotation_summary ?? "No frame summary yet.",
    frameObjects: latestInsight?.objects ?? [],
    qaHistory: mission.qa_history.map((qa) => ({
      worker_text: qa.worker_text,
      ai_answer: qa.ai_answer,
    })),
    keyframeDataUrl: body.keyframe,
  });

  const answerLocalized = await translateText({
    text: openrouter.output.answer_en,
    targetLanguage: mission.language,
  });

  const followupLocalized = await translateText({
    text: openrouter.output.followup_hint_en,
    targetLanguage: mission.language,
  });

  const turn: QATurn = {
    qa_id: makeId("qa"),
    ts: nowIso(),
    worker_text: body.worker_question,
    ai_answer: answerLocalized,
    model: openrouter.model,
  };

  mission.session_state = "ACTIVE";
  mission.qa_history.push(turn);
  mission.qa_history = mission.qa_history.slice(-60);

  mission.turns.push({
    turn_id: makeId("turn"),
    ts: turn.ts,
    instruction: answerLocalized,
    safety_note: followupLocalized,
    focus_targets: (latestInsight?.objects ?? []).slice(0, 3).map((obj) => obj.name),
    transcript: body.worker_question,
    annotation_count: mission.annotation_history.length,
  });
  mission.turns = mission.turns.slice(-80);

  const saved = upsertMission(mission);

  return NextResponse.json({
    answer: answerLocalized,
    followup_hint: followupLocalized,
    language: mission.language,
    model: openrouter.model,
    mission: saved,
  });
}
