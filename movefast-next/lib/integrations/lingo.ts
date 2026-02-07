import { LingoDotDevEngine } from "lingo.dev/sdk";

import { WorkerLanguage } from "@/lib/mission-types";
import { localeFromWorkerLanguage } from "@/lib/multilang";

declare global {
  var __LINGO_ENGINE__: LingoDotDevEngine | undefined;
}

function getLingoEngine(): LingoDotDevEngine | null {
  const apiKey = process.env.LINGO_API_KEY;
  if (!apiKey) return null;

  const existing = globalThis.__LINGO_ENGINE__;
  if (existing) return existing;

  const created = new LingoDotDevEngine({ apiKey });
  globalThis.__LINGO_ENGINE__ = created;
  return created;
}

export async function translateText(input: {
  text: string;
  targetLanguage: WorkerLanguage;
}): Promise<string> {
  if (input.targetLanguage === "en") return input.text;

  const engine = getLingoEngine();
  if (!engine) return input.text;

  try {
    const translated = await engine.localizeText(input.text, {
      sourceLocale: "en",
      targetLocale: localeFromWorkerLanguage(input.targetLanguage),
      fast: true,
    });
    return translated;
  } catch {
    return input.text;
  }
}
