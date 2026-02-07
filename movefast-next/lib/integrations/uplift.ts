import { WorkerLanguage } from "@/lib/mission-types";

const UPLIFT_BASE_URL = process.env.UPLIFT_BASE_URL ?? "https://api.upliftai.org";

const VOICE_BY_LANG: Record<WorkerLanguage, string> = {
  en: "v_8eelc901",
  ar: "v_30s70t3a",
  hi: "v_8eelc901",
  ur: "v_30s70t3a",
  tl: "v_8eelc901",
};

function getUpliftKey() {
  const key = process.env.UPLIFT_API_KEY;
  if (!key) throw new Error("UPLIFT_API_KEY is missing");
  return key;
}

function normalizeSttLanguage(): "ur" {
  // Uplift STT endpoint currently accepts `ur` in this API surface.
  // Use the supported value for reliability in demo mode.
  return "ur";
}

export async function upliftTextToSpeech(input: {
  text: string;
  language: WorkerLanguage;
}) {
  const apiKey = getUpliftKey();
  const voice = VOICE_BY_LANG[input.language] ?? VOICE_BY_LANG.en;

  const response = await fetch(`${UPLIFT_BASE_URL}/v1/synthesis/text-to-speech`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      text: input.text,
      voiceId: voice,
      outputFormat: "MP3_22050_128",
    }),
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Uplift TTS failed (${response.status}): ${message}`);
  }

  const contentType = response.headers.get("content-type") ?? "audio/mpeg";
  const audioBuffer = await response.arrayBuffer();
  return { audioBuffer, contentType };
}

export async function upliftSpeechToText(input: {
  audioFile: Blob;
  language: WorkerLanguage;
}) {
  const apiKey = getUpliftKey();
  const form = new FormData();
  form.append("file", input.audioFile, "worker_audio.webm");
  form.append("language", normalizeSttLanguage());
  form.append("model", "scribe-mini");

  const response = await fetch(`${UPLIFT_BASE_URL}/v1/transcribe/speech-to-text`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Uplift STT failed (${response.status}): ${message}`);
  }

  const payload = (await response.json()) as {
    text?: string;
    transcript?: string;
    data?: { text?: string };
  };
  return payload.text ?? payload.transcript ?? payload.data?.text ?? "";
}
