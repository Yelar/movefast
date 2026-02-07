const GROQ_BASE_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = process.env.GROQ_MODEL ?? "openai/gpt-oss-20b";

export type GroqWalkthroughInput = {
  supervisorPrompt: string;
  transcript: string;
  annotationSummary: string;
  previousInstruction?: string;
};

export type GroqWalkthroughOutput = {
  instruction_en: string;
  safety_note_en: string;
  focus_targets: string[];
};

function safeJsonParse<T>(value: string): T | null {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export async function generateWalkthroughWithGroq(
  input: GroqWalkthroughInput,
): Promise<{ output: GroqWalkthroughOutput; model: string }> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return {
      model: "rule-fallback",
      output: {
        instruction_en:
          "Scan the highlighted areas from left to right and confirm what you see before taking the next action.",
        safety_note_en:
          "Keep a safe distance, do not touch unknown equipment, and escalate if uncertain.",
        focus_targets: ["highlighted area", "labels", "visible status"],
      },
    };
  }

  const systemPrompt = [
    "You are a field walkthrough assistant for public-sector workers.",
    "Generate concise, safe visual-only instructions.",
    "Never suggest dangerous actions (no opening panels, no touching live components).",
    "Output only valid JSON with keys: instruction_en, safety_note_en, focus_targets (array of <=3).",
  ].join(" ");

  const userPrompt = JSON.stringify(input);

  const response = await fetch(GROQ_BASE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      temperature: 0.2,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Groq failed (${response.status}): ${message}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    model?: string;
  };

  const content = payload.choices?.[0]?.message?.content ?? "{}";
  const parsed = safeJsonParse<GroqWalkthroughOutput>(content);

  if (!parsed?.instruction_en) {
    return {
      model: payload.model ?? GROQ_MODEL,
      output: {
        instruction_en: "Hold steady and inspect the highlighted regions carefully.",
        safety_note_en:
          "Do not perform risky actions. Request supervisor support if visibility is poor.",
        focus_targets: ["highlighted area", "condition", "identification label"],
      },
    };
  }

  return {
    model: payload.model ?? GROQ_MODEL,
    output: {
      instruction_en: parsed.instruction_en,
      safety_note_en: parsed.safety_note_en,
      focus_targets: parsed.focus_targets?.slice(0, 3) ?? [],
    },
  };
}
