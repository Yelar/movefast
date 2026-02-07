"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { saveMissionLocal } from "@/lib/mission-client-storage";
import { MissionSession, WorkerLanguage } from "@/lib/mission-types";
import { isRtlLanguage, LANG_OPTIONS, tr } from "@/lib/multilang";

export default function SupervisorPage() {
  const [prompt, setPrompt] = useState(
    "Inspect the area, identify key assets, confirm labels and visible condition, and report any anomalies safely.",
  );
  const [language, setLanguage] = useState<WorkerLanguage>("en");
  const [siteId, setSiteId] = useState("SITE-001");
  const [workerId, setWorkerId] = useState("WORKER-001");
  const [mission, setMission] = useState<MissionSession | null>(null);
  const [busy, setBusy] = useState(false);

  const dir = useMemo(() => (isRtlLanguage(language) ? "rtl" : "ltr"), [language]);

  async function createMission() {
    if (!prompt.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/mission/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supervisor_prompt: prompt,
          language,
          site_id: siteId,
          worker_id: workerId,
        }),
      });

      const payload = (await res.json()) as { mission?: MissionSession; error?: string };
      if (!payload.mission) return;

      saveMissionLocal(payload.mission);
      setMission(payload.mission);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir={dir} className={`mx-auto min-h-screen w-full max-w-4xl px-4 py-8 sm:px-6 ${isRtlLanguage(language) ? "font-ar" : ""}`}>
      <section className="card space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{tr("app_name", language)}</h1>
            <p className="text-sm text-slate-600">Supervisor mission control</p>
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
          <span className="mb-1 block font-semibold text-slate-700">{tr("supervisor_prompt", language)}</span>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={6}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            placeholder="Describe exactly what the worker should do and verify."
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block font-semibold text-slate-700">Site ID</span>
            <input
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-semibold text-slate-700">Worker ID</span>
            <input
              value={workerId}
              onChange={(e) => setWorkerId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={createMission}
          disabled={busy}
          className="rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white disabled:opacity-60"
        >
          {busy ? "..." : tr("create_mission", language)}
        </button>

        {mission ? (
          <section className="card space-y-2 p-4 text-sm">
            <h2 className="font-semibold text-slate-900">Mission Created</h2>
            <p>
              <span className="font-medium">Mission ID:</span> {mission.mission_id}
            </p>
            <p>
              <span className="font-medium">Language:</span> {mission.language}
            </p>
            <p>
              <span className="font-medium">Prompt:</span> {mission.supervisor_prompt}
            </p>
            <Link href={`/worker?mission_id=${mission.mission_id}`} className="inline-block rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">
              Open Worker Walkthrough
            </Link>
          </section>
        ) : null}
      </section>
    </main>
  );
}
