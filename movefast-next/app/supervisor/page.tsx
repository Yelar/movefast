"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { listMissionsLocal, saveMissionLocal } from "@/lib/mission-client-storage";
import { MissionSession, WorkerLanguage } from "@/lib/mission-types";
import { isRtlLanguage, LANG_OPTIONS, tr } from "@/lib/multilang";

export default function SupervisorPage() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [prompt, setPrompt] = useState(
    "Inspect the site, identify key assets, verify visible labels/condition, and coach worker to produce a concise field report.",
  );
  const [language, setLanguage] = useState<WorkerLanguage>("en");
  const [siteId, setSiteId] = useState("SITE-001");
  const [workerId, setWorkerId] = useState("WORKER-001");

  const [missions, setMissions] = useState<MissionSession[]>([]);
  const [selectedMissionId, setSelectedMissionId] = useState<string | null>(null);
  const [selectedMission, setSelectedMission] = useState<MissionSession | null>(null);

  const [busyCreate, setBusyCreate] = useState(false);
  const [busyLoad, setBusyLoad] = useState(false);
  const [status, setStatus] = useState("Ready");

  const dir = useMemo(() => (isRtlLanguage(language) ? "rtl" : "ltr"), [language]);

  useEffect(() => {
    setIsHydrated(true);

    const syncMissions = () => {
      setMissions(listMissionsLocal());
    };

    syncMissions();
    const requestedMissionId = new URLSearchParams(window.location.search).get(
      "mission_id",
    );
    if (requestedMissionId) {
      setSelectedMissionId(requestedMissionId);
    }

    window.addEventListener("missions:changed", syncMissions);
    window.addEventListener("storage", syncMissions);

    return () => {
      window.removeEventListener("missions:changed", syncMissions);
      window.removeEventListener("storage", syncMissions);
    };
  }, []);

  useEffect(() => {
    if (!selectedMissionId) {
      setSelectedMission(null);
      return;
    }

    const local = listMissionsLocal().find((item) => item.mission_id === selectedMissionId);
    if (local) {
      setSelectedMission(local);
      setLanguage(local.language);
    }

    void loadMission(selectedMissionId);
  }, [selectedMissionId]);

  async function loadMission(missionId: string) {
    setBusyLoad(true);
    try {
      const res = await fetch(`/api/mission/${missionId}`);
      const payload = (await res.json()) as { mission?: MissionSession; error?: string };
      if (!res.ok || !payload.mission) {
        setStatus(payload.error ?? "Failed to load mission");
        return;
      }

      saveMissionLocal(payload.mission);
      setSelectedMission(payload.mission);
      setLanguage(payload.mission.language);
      setStatus(`Loaded mission ${missionId}`);
    } finally {
      setBusyLoad(false);
    }
  }

  async function createMission() {
    if (!prompt.trim()) return;

    setBusyCreate(true);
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
      if (!res.ok || !payload.mission) {
        setStatus(payload.error ?? "Mission creation failed");
        return;
      }

      saveMissionLocal(payload.mission);
      setSelectedMissionId(payload.mission.mission_id);
      setSelectedMission(payload.mission);
      setMissions(listMissionsLocal());
      setStatus(`Mission created: ${payload.mission.mission_id}`);
    } finally {
      setBusyCreate(false);
    }
  }

  const report = selectedMission?.final_report;

  return (
    <main
      dir={dir}
      className={`mx-auto min-h-screen w-full max-w-6xl space-y-4 px-4 py-6 sm:px-6 ${isRtlLanguage(language) ? "font-ar" : ""}`}
    >
      <section className="card space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Supervisor Mission Control</h1>
            <p className="text-sm text-slate-600">Create mission prompts and review final worker reports.</p>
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

        <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-800">Create Mission</h2>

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
                placeholder="Describe exactly what worker should inspect, capture, and report."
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
              disabled={busyCreate}
              className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white disabled:opacity-60"
            >
              {busyCreate ? "Creating..." : tr("create_mission", language)}
            </button>

            {selectedMission ? (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-900">
                <p className="font-semibold">Current Mission</p>
                <p className="mt-1">ID: {selectedMission.mission_id}</p>
                <p>State: {selectedMission.session_state}</p>
                <Link
                  href={`/worker?mission_id=${selectedMission.mission_id}`}
                  className="mt-2 inline-block rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white"
                >
                  Open Worker Walkthrough
                </Link>
              </div>
            ) : null}
          </section>

          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">Mission Reports</h2>
              {busyLoad ? <span className="text-xs text-slate-500">Loading...</span> : null}
            </div>

            {!isHydrated ? (
              <p className="text-xs text-slate-500">Loading local missions...</p>
            ) : missions.length === 0 ? (
              <p className="text-xs text-slate-500">No missions yet.</p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {missions.map((item) => (
                  <button
                    key={item.mission_id}
                    type="button"
                    onClick={() => setSelectedMissionId(item.mission_id)}
                    className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition ${
                      item.mission_id === selectedMissionId
                        ? "border-indigo-400 bg-indigo-50"
                        : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <p className="font-semibold text-slate-800">{item.mission_id}</p>
                    <p className="text-slate-600">{item.session_state}</p>
                    <p className="line-clamp-2 text-slate-500">{item.supervisor_prompt}</p>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-800">Selected Mission Review</h2>

          {!selectedMission ? (
            <p className="mt-2 text-xs text-slate-500">Pick a mission from the list to review telemetry and final report.</p>
          ) : !report ? (
            <div className="mt-2 space-y-2 text-xs text-slate-600">
              <p>No final report yet. Worker must press &quot;Finish Session&quot; in worker view.</p>
              <p>
                Live telemetry: frames {selectedMission.frame_insights.length}, Q&A {selectedMission.qa_history.length}.
              </p>
            </div>
          ) : (
            <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_1fr]">
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <p className="font-semibold text-slate-800">Localized Summary</p>
                  <p className="mt-1 text-slate-700">{report.summary}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <p className="font-semibold text-slate-800">Summary (EN)</p>
                  <p className="mt-1 text-slate-700">{report.summary_en}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <p className="font-semibold text-slate-800">Learning Obstacles</p>
                  <ul className="mt-1 space-y-1 text-slate-700">
                    {report.obstacles.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <p className="font-semibold text-slate-800">Transcript</p>
                  {report.transcript.length === 0 ? (
                    <p className="mt-1 text-slate-500">No Q&A transcript found.</p>
                  ) : (
                    <div className="mt-1 max-h-48 space-y-2 overflow-y-auto pr-1">
                      {report.transcript.map((turn) => (
                        <div key={turn.qa_id} className="rounded-lg border border-slate-200 bg-white p-2">
                          <p className="font-medium text-slate-800">Worker: {turn.worker_text}</p>
                          <p className="mt-1 text-slate-700">AI: {turn.ai_answer}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <p className="font-semibold text-slate-800">Frame Highlights</p>
                  <div className="mt-1 max-h-48 space-y-2 overflow-y-auto pr-1">
                    {report.frame_highlights.slice(-8).map((frame) => (
                      <div key={frame.insight_id} className="rounded-lg border border-slate-200 bg-white p-2">
                        <p className="font-medium text-slate-800">{frame.objective_progress}</p>
                        <p className="text-slate-600">Objects: {frame.objects.map((obj) => obj.name).join(", ") || "none"}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
          Status: {status}
        </p>
      </section>
    </main>
  );
}
