export type OpenRouterWalkthroughInput = {
  supervisorPrompt: string;
  transcript: string;
  annotationSummary: string;
  previousInstruction?: string;
  recentTurns?: Array<{ instruction: string; transcript?: string }>;
  keyframeDataUrl?: string;
};

export type OpenRouterWalkthroughOutput = {
  instruction_en: string;
  safety_note_en: string;
  focus_targets: string[];
};

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_MODEL =
  process.env.OPENROUTER_MODEL ?? "qwen/qwen-2.5-vl-7b-instruct";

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

export async function generateWalkthroughWithOpenRouter(
  input: OpenRouterWalkthroughInput,
): Promise<{ output: OpenRouterWalkthroughOutput; model: string }> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return {
      model: "rule-fallback",
      output: {
        instruction_en:
          "Inspect the highlighted regions and confirm visible condition before next action.",
        safety_note_en:
          "Keep a safe distance and avoid touching unknown equipment.",
        focus_targets: ["highlighted area", "label", "visible status"],
      },
    };
  }

  const recentTurnsText = (input.recentTurns ?? [])
    .slice(-4)
    .map((turn, idx) => {
      const q = turn.transcript?.trim() ? `question=${turn.transcript}` : "";
      return `turn_${idx + 1}: instruction=${turn.instruction}; ${q}`;
    })
    .join("\n");

  const systemPrompt = [
    "You are a realtime field guidance assistant for a worker in a public-sector environment.",
    "Use camera-visible context and annotation summary to produce concise next guidance.",
    "If transcript contains a direct question from worker, answer it directly first, then provide next visual action.",
    "Never suggest dangerous actions. Do not suggest opening electrical panels or touching live components.",
    "Output STRICT JSON only with keys: instruction_en, safety_note_en, focus_targets (array max 3 strings).",
  ].join(" ");

  const textualContext = [
    `supervisor_prompt: ${input.supervisorPrompt}`,
    `worker_transcript: ${input.transcript || "(none)"}`,
    `annotation_summary: ${input.annotationSummary}`,
    `previous_instruction: ${input.previousInstruction ?? "(none)"}`,
    `recent_turns:\n${recentTurnsText || "(none)"}`,
  ].join("\n");

  const content: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  > = [{ type: "text", text: textualContext }];

  if (input.keyframeDataUrl?.startsWith("data:image/")) {
    content.push({
      type: "image_url",
      image_url: { url: input.keyframeDataUrl },
    });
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

  const parsed = safeJsonParse<OpenRouterWalkthroughOutput>(
    extractJsonObject(contentText),
  );

  if (!parsed?.instruction_en) {
    return {
      model: payload.model ?? OPENROUTER_MODEL,
      output: {
        instruction_en:
          "Hold the camera steady and inspect the strongest highlighted object carefully.",
        safety_note_en:
          "If visibility is poor, move to a safer angle and ask supervisor for support.",
        focus_targets: ["largest highlight", "readable label", "condition"],
      },
    };
  }

  return {
    model: payload.model ?? OPENROUTER_MODEL,
    output: {
      instruction_en: parsed.instruction_en,
      safety_note_en: parsed.safety_note_en,
      focus_targets: (parsed.focus_targets ?? []).slice(0, 3),
    },
  };
}
