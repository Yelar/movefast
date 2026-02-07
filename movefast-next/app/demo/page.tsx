"use client";

import Link from "next/link";
import { useState } from "react";

import { WorkerLanguage } from "@/lib/mission-types";
import { LANG_OPTIONS } from "@/lib/multilang";

export default function DemoPage() {
  const [language, setLanguage] = useState<WorkerLanguage>("en");
  const [text, setText] = useState("Please inspect highlighted area and confirm label readability.");
  const [translated, setTranslated] = useState("");
  const [transcript, setTranscript] = useState("");
  const [status, setStatus] = useState("");

  async function runTranslation() {
    setStatus("Translating with Lingo...");
    const res = await fetch("/api/lingo/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, target_language: language }),
    });

    const payload = (await res.json()) as { translated?: string; error?: string };
    if (!payload.translated) {
      setStatus(payload.error ?? "Translation failed");
      return;
    }

    setTranslated(payload.translated);
    setStatus("Translation ready.");
  }

  async function runTts() {
    setStatus("Generating speech with Uplift...");
    const res = await fetch("/api/uplift/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: translated || text, language }),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setStatus(payload.error ?? "Uplift TTS failed");
      return;
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    await audio.play().catch(() => undefined);
    audio.onended = () => URL.revokeObjectURL(url);
    setStatus("Speech played.");
  }

  async function runMockStt() {
    setStatus("STT requires recording from Worker page.");
    setTranscript("Use Worker page voice record button to test live Uplift STT.");
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl space-y-4 px-4 py-8 sm:px-6">
      <section className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Integration Demo</h1>
            <p className="text-sm text-slate-600">Quick test surface for Lingo + Uplift adapters.</p>
          </div>
          <div className="flex gap-2 text-sm">
            <Link href="/" className="rounded-lg bg-slate-100 px-3 py-2 font-medium text-slate-700">
              Home
            </Link>
            <Link href="/worker" className="rounded-lg bg-indigo-600 px-3 py-2 font-medium text-white">
              Worker
            </Link>
          </div>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-semibold text-slate-700">Language</span>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as WorkerLanguage)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            {LANG_OPTIONS.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-semibold text-slate-700">Input text</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
        </label>

        <div className="grid gap-2 sm:grid-cols-3">
          <button type="button" onClick={runTranslation} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white">
            Translate (Lingo)
          </button>
          <button type="button" onClick={runTts} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white">
            Speak (Uplift TTS)
          </button>
          <button type="button" onClick={runMockStt} className="rounded-lg bg-slate-700 px-3 py-2 text-sm font-semibold text-white">
            STT Info
          </button>
        </div>

        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <p className="font-semibold text-slate-800">Translated</p>
          <p className="mt-1 text-slate-700">{translated || "-"}</p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <p className="font-semibold text-slate-800">STT</p>
          <p className="mt-1 text-slate-700">{transcript || "-"}</p>
        </section>

        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">Status: {status || "idle"}</p>
      </section>
    </main>
  );
}
