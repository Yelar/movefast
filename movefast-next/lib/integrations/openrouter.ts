import { FrameInsight, QATurn } from "@/lib/mission-types";

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_MODEL =
  process.env.OPENROUTER_MODEL ?? "qwen/qwen-2.5-vl-7b-instruct";

export type OpenRouterFrameInput = {
  supervisorPrompt: string;
  annotationSummary: string;
  keyframeDataUrl?: string;
};

export type OpenRouterFrameOutput = {
  objects: Array<{ name: string; condition: string; confidence: number }>;
  hazards: string[];
  objective_progress: string;
  annotation_summary: string;
};

export type OpenRouterAnswerInput = {
  supervisorPrompt: string;
  workerQuestion: string;
  latestFrameSummary: string;
  frameObjects: Array<{ name: string; condition: string; confidence: number }>;
  qaHistory: Pick<QATurn, "worker_text" | "ai_answer">[];
  keyframeDataUrl?: string;
};

export type OpenRouterAnswerOutput = {
  answer_en: string;
  followup_hint_en: string;
};

function extractJsonObject(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) return trimmed;

  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) return fence[1].trim();

  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first >= 0 && last > first) return trimmed.slice(first, last + 1);
  return "{}";
}

function safeJsonParse<T>(value: string): T | null {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

function fallbackFrameOutput(annotationSummary: string): OpenRouterFrameOutput {
  return {
    objects: [
      { name: "target_object", condition: "visible", confidence: 0.6 },
      { name: "surrounding_area", condition: "check_required", confidence: 0.55 },
    ],
    hazards: [],
    objective_progress: "Objective in progress. Keep camera steady and continue collecting evidence.",
    annotation_summary: annotationSummary,
  };
}

function fallbackAnswerOutput(): OpenRouterAnswerOutput {
  return {
    answer_en:
      "Based on current view, focus on clearly visible labels and object condition. Ask supervisor if something is unclear.",
    followup_hint_en: "Move closer to the most relevant highlighted object and keep frame steady.",
  };
}

async function callOpenRouter(
  content: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  >,
  systemPrompt: string,
) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return { contentText: null, model: "rule-fallback" };
  }

  const response = await fetch(OPENROUTER_BASE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "HTTP-Referer": process.env.OPENROUTER_SITE_URL ?? "http://localhost:3000",
      "X-Title": "Field Guidance AI",
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content },
      ],
    }),
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`OpenRouter failed (${response.status}): ${message}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{
      message?: {
        content?: string | Array<{ type?: string; text?: string }>;
      };
    }>;
    model?: string;
  };

  const contentRaw = payload.choices?.[0]?.message?.content;
  let contentText = "{}";
  if (typeof contentRaw === "string") {
    contentText = contentRaw;
  } else if (Array.isArray(contentRaw)) {
    contentText = contentRaw.map((part) => part.text ?? "").join("\n");
  }

  return {
    contentText,
    model: payload.model ?? OPENROUTER_MODEL,
  };
}

export async function analyzeFrameWithOpenRouter(
  input: OpenRouterFrameInput,
): Promise<{ output: OpenRouterFrameOutput; model: string }> {
  const systemPrompt = [
    "You are a visual inspection assistant.",
    "Identify clearly visible objects and conditions from image + annotation summary.",
    "Do not hallucinate dangerous actions.",
    "Output STRICT JSON only with keys: objects, hazards, objective_progress, annotation_summary.",
    "objects is array of {name, condition, confidence} with max 5 entries.",
  ].join(" ");

  const content: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  > = [
    {
      type: "text",
      text: [
        `objective: ${input.supervisorPrompt}`,
        `cv_annotation_summary: ${input.annotationSummary}`,
      ].join("\n"),
    },
  ];

  if (input.keyframeDataUrl?.startsWith("data:image/")) {
    content.push({
      type: "image_url",
      image_url: { url: input.keyframeDataUrl },
    });
  }

  const result = await callOpenRouter(content, systemPrompt);

  if (!result.contentText) {
    return { output: fallbackFrameOutput(input.annotationSummary), model: result.model };
  }

  const parsed = safeJsonParse<OpenRouterFrameOutput>(
    extractJsonObject(result.contentText),
  );

  if (!parsed?.objects || !Array.isArray(parsed.objects)) {
    return { output: fallbackFrameOutput(input.annotationSummary), model: result.model };
  }

  return {
    model: result.model,
    output: {
      objects: parsed.objects.slice(0, 5).map((item) => ({
        name: item.name,
        condition: item.condition,
        confidence: Math.max(0, Math.min(1, item.confidence ?? 0.5)),
      })),
      hazards: (parsed.hazards ?? []).slice(0, 5),
      objective_progress: parsed.objective_progress ?? "Objective in progress.",
      annotation_summary: parsed.annotation_summary ?? input.annotationSummary,
    },
  };
}

export async function answerQuestionWithOpenRouter(
  input: OpenRouterAnswerInput,
): Promise<{ output: OpenRouterAnswerOutput; model: string }> {
  const historyText = input.qaHistory
    .slice(-6)
    .map((entry, idx) => `q${idx + 1}: ${entry.worker_text}\na${idx + 1}: ${entry.ai_answer}`)
    .join("\n");

  const objectsText = input.frameObjects
    .slice(0, 5)
    .map((item, idx) =>
      `${idx + 1}. ${item.name} | condition=${item.condition} | conf=${item.confidence.toFixed(2)}`,
    )
    .join("\n");

  const systemPrompt = [
    "You are a realtime worker copilot.",
    "Answer worker question concisely using current visual context and past conversation.",
    "After answering, provide one short next-step hint.",
    "Never propose dangerous actions.",
    "Output STRICT JSON with keys: answer_en, followup_hint_en.",
  ].join(" ");

  const content: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  > = [
    {
      type: "text",
      text: [
        `objective: ${input.supervisorPrompt}`,
        `worker_question: ${input.workerQuestion}`,
        `latest_frame_summary: ${input.latestFrameSummary}`,
        `objects:\n${objectsText || "(none)"}`,
        `conversation_history:\n${historyText || "(none)"}`,
      ].join("\n"),
    },
  ];

  if (input.keyframeDataUrl?.startsWith("data:image/")) {
    content.push({
      type: "image_url",
      image_url: { url: input.keyframeDataUrl },
    });
  }

  const result = await callOpenRouter(content, systemPrompt);

  if (!result.contentText) {
    return { output: fallbackAnswerOutput(), model: result.model };
  }

  const parsed = safeJsonParse<OpenRouterAnswerOutput>(
    extractJsonObject(result.contentText),
  );

  if (!parsed?.answer_en) {
    return { output: fallbackAnswerOutput(), model: result.model };
  }

  return {
    model: result.model,
    output: {
      answer_en: parsed.answer_en,
      followup_hint_en:
        parsed.followup_hint_en ??
        "Keep the target object centered and capture clearer visual evidence.",
    },
  };
}
