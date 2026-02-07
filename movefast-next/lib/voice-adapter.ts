"use client";

import { Language } from "@/lib/types";

type SpeechRecognitionResultLike = {
  results?: ArrayLike<ArrayLike<{ transcript?: string }>>;
};

interface SpeechRecognitionLike {
  lang: string;
  maxAlternatives: number;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionResultLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    webkitSpeechRecognition?: SpeechRecognitionCtor;
    SpeechRecognition?: SpeechRecognitionCtor;
  }
}

type ListenResult = {
  text: string;
  source: "uplift-fallback";
};

export async function speak(text: string, lang: Language): Promise<void> {
  if (typeof window === "undefined" || !window.speechSynthesis) return;

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang === "ar" ? "ar-AE" : "en-US";
  utter.rate = 1;

  await new Promise<void>((resolve) => {
    utter.onend = () => resolve();
    utter.onerror = () => resolve();
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  });
}

export async function listen(lang: Language): Promise<ListenResult> {
  if (typeof window === "undefined") {
    return { text: "", source: "uplift-fallback" };
  }

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    return { text: "", source: "uplift-fallback" };
  }

  const recognition = new Recognition();
  recognition.lang = lang === "ar" ? "ar-AE" : "en-US";
  recognition.maxAlternatives = 1;
  recognition.interimResults = false;

  return new Promise<ListenResult>((resolve) => {
    recognition.onresult = (event) => {
      const text = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
      resolve({ text, source: "uplift-fallback" });
    };
    recognition.onerror = () => {
      resolve({ text: "", source: "uplift-fallback" });
    };
    recognition.onend = () => {
      resolve({ text: "", source: "uplift-fallback" });
    };

    try {
      recognition.start();
    } catch {
      resolve({ text: "", source: "uplift-fallback" });
    }
  });
}

export function normalizeVoiceCommand(input: string, lang: Language):
  | "next"
  | "repeat"
  | "confirm"
  | "retake"
  | null {
  const value = input.trim().toLowerCase();
  if (!value) return null;

  const enMap: Record<string, "next" | "repeat" | "confirm" | "retake"> = {
    next: "next",
    repeat: "repeat",
    done: "confirm",
    confirm: "confirm",
    retake: "retake",
  };

  const arMap: Record<string, "next" | "repeat" | "confirm" | "retake"> = {
    التالي: "next",
    اعد: "repeat",
    "أعد": "repeat",
    تم: "confirm",
    "أعد التصوير": "retake",
    "اعد التصوير": "retake",
  };

  if (lang === "ar") return arMap[value] ?? enMap[value] ?? null;
  return enMap[value] ?? null;
}
