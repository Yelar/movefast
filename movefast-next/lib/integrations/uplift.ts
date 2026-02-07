import { WorkerLanguage } from "@/lib/mission-types";

const UPLIFT_BASE_URL = process.env.UPLIFT_BASE_URL ?? "https://api.upliftai.org";

const VOICE_BY_LANG: Record<WorkerLanguage, string> = {
  en: "v_8eelc901",
  ar: "v_30s70t3a",
  hi: "v_8eelc901",
  ur: "v_30s70t3a",
  tl: "v_8eelc901",
};

const DEFAULT_VOICE = "v_8eelc901";

function getUpliftKey() {
  const key = process.env.UPLIFT_API_KEY;
  if (!key) throw new Error("UPLIFT_API_KEY is missing");
  return key;
}

function parseAudioExtension(fileName: string, mimeType: string): string {
  const directExt = fileName.split(".").pop()?.toLowerCase();
  if (directExt && ["webm", "mp3", "wav", "m4a", "mp4", "ogg"].includes(directExt)) {
    return directExt;
  }

  if (mimeType.includes("mp4")) return "m4a";
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return "mp3";
  if (mimeType.includes("wav")) return "wav";
  if (mimeType.includes("ogg")) return "ogg";
  return "webm";
}

async function extractTtsAudio(response: Response): Promise<{ audioBuffer: ArrayBuffer; contentType: string }> {
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.startsWith("audio/")) {
    return {
      audioBuffer: await response.arrayBuffer(),
      contentType,
    };
  }

  const payload = (await response.json().catch(() => ({}))) as {
    audio?: string;
    audio_base64?: string;
    audioUrl?: string;
    url?: string;
    contentType?: string;
  };

  const base64 = payload.audio_base64 ?? payload.audio;
  if (base64) {
    const buffer = Buffer.from(base64, "base64");
    return {
      audioBuffer: buffer.buffer.slice(
        buffer.byteOffset,
        buffer.byteOffset + buffer.byteLength,
      ),
      contentType: payload.contentType ?? "audio/mpeg",
    };
  }

  const remoteAudioUrl = payload.audioUrl ?? payload.url;
  if (remoteAudioUrl) {
    const audioResponse = await fetch(remoteAudioUrl);
    if (!audioResponse.ok) {
      throw new Error(`Uplift TTS remote audio URL failed (${audioResponse.status})`);
    }
    return {
      audioBuffer: await audioResponse.arrayBuffer(),
      contentType: audioResponse.headers.get("content-type") ?? "audio/mpeg",
    };
  }

  throw new Error("Uplift TTS response did not include audio content");
}

export async function upliftTextToSpeech(input: {
  text: string;
  language: WorkerLanguage;
}) {
  const apiKey = getUpliftKey();

  const endpoints = [
    "/v1/synthesis/text-to-speech",
    "/v1/speech/text-to-speech",
  ];

  const candidateVoices = Array.from(
    new Set([VOICE_BY_LANG[input.language], DEFAULT_VOICE, "v_30s70t3a"]).values(),
  );

  const errors: string[] = [];

  for (const endpoint of endpoints) {
    for (const voiceId of candidateVoices) {
      const response = await fetch(`${UPLIFT_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          text: input.text,
          voiceId,
          voice_id: voiceId,
          outputFormat: "MP3_22050_128",
          output_format: "MP3_22050_128",
        }),
      });

      if (!response.ok) {
        const message = await response.text().catch(() => "");
        errors.push(`${endpoint} voice=${voiceId} -> ${response.status} ${message}`);
        continue;
      }

      try {
        return await extractTtsAudio(response);
      } catch (error) {
        errors.push(
          `${endpoint} voice=${voiceId} parse failed: ${
            error instanceof Error ? error.message : "unknown"
          }`,
        );
      }
    }
  }

  throw new Error(`Uplift TTS failed. Attempts: ${errors.join(" | ")}`);
}

export async function upliftSpeechToText(input: {
  audioFile: File;
  language: WorkerLanguage;
}) {
  const apiKey = getUpliftKey();

  const endpoints = [
    "/v1/transcribe/speech-to-text",
    "/v1/speech/transcribe",
  ];

  // Uplift STT currently guarantees `ur`; keep it first to avoid avoidable 400s.
  const languages = Array.from(new Set(["ur", input.language, "en"]).values());
  const extension = parseAudioExtension(input.audioFile.name, input.audioFile.type);
  const fileName = `worker_audio.${extension}`;

  const errors: string[] = [];

  for (const endpoint of endpoints) {
    for (const language of languages) {
      const form = new FormData();
      form.append("file", input.audioFile, fileName);
      form.append("audio", input.audioFile, fileName);
      form.append("language", language);
      form.append("model", "scribe-mini");

      const response = await fetch(`${UPLIFT_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: form,
      });

      if (!response.ok) {
        const message = await response.text().catch(() => "");
        errors.push(`${endpoint} lang=${language} -> ${response.status} ${message}`);
        continue;
      }

      const payload = (await response.json().catch(() => ({}))) as {
        text?: string;
        transcript?: string;
        data?: { text?: string };
        result?: { text?: string };
      };

      const transcript =
        payload.text ?? payload.transcript ?? payload.data?.text ?? payload.result?.text;

      if (transcript?.trim()) {
        return transcript.trim();
      }

      errors.push(`${endpoint} lang=${language} -> empty transcript`);
    }
  }

  throw new Error(`Uplift STT failed. Attempts: ${errors.join(" | ")}`);
}
