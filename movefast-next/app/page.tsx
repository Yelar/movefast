"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { listMissionsLocal } from "@/lib/mission-client-storage";
import { MissionSession } from "@/lib/mission-types";

export default function HomePage() {
  const [missions, setMissions] = useState<MissionSession[] | null>(null);

  useEffect(() => {
    const sync = () => {
      setMissions(listMissionsLocal().slice(0, 8));
    };

    const timeoutId = window.setTimeout(sync, 0);
    window.addEventListener("missions:changed", sync);
    window.addEventListener("storage", sync);

    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener("missions:changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const activeMissions = useMemo(
    () =>
      (missions ?? []).filter((mission) => mission.session_state !== "FINISHED").length,
    [missions],
  );

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8 sm:px-6">
      <section className="card space-y-6 p-6 sm:p-8">
        <div className="space-y-2">
          <p className="inline-flex rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
            Hackathon MVP
          </p>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
            Field Guidance Agent
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 sm:text-base">
            Supervisor writes objective, worker runs live camera + mic, Qwen-VL analyzes frames every 5s, and Uplift handles voice conversation.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Link
            href="/supervisor"
            className="rounded-2xl bg-emerald-600 px-4 py-4 text-center text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            Supervisor Control
          </Link>
          <Link
            href="/worker"
            className="rounded-2xl bg-indigo-600 px-4 py-4 text-center text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Worker Session
          </Link>
          <Link
            href="/demo"
            className="rounded-2xl bg-slate-800 px-4 py-4 text-center text-sm font-semibold text-white shadow-sm transition hover:bg-slate-900"
          >
            Demo Helpers
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
            <p className="text-slate-500">Saved missions</p>
            <p className="text-xl font-bold text-slate-900">{missions ? missions.length : "-"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
            <p className="text-slate-500">Active missions</p>
            <p className="text-xl font-bold text-slate-900">{missions ? activeMissions : "-"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
            <p className="text-slate-500">Realtime frame interval</p>
            <p className="text-xl font-bold text-slate-900">5s</p>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-800">Recent Missions</h2>
          {!missions ? (
            <p className="mt-2 text-xs text-slate-500">Loading local missions...</p>
          ) : missions.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">No missions yet. Start from Supervisor Control.</p>
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {missions.map((mission) => (
                <div key={mission.mission_id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <p className="font-semibold text-slate-800">{mission.mission_id}</p>
                  <p className="text-slate-600">State: {mission.session_state}</p>
                  <p className="text-slate-500">Frames: {mission.frame_insights.length} | Q&A: {mission.qa_history.length}</p>
                  <p className="mt-1 line-clamp-2 text-slate-700">{mission.supervisor_prompt}</p>
                  <div className="mt-2 flex gap-2">
                    <Link href={`/worker?mission_id=${mission.mission_id}`} className="rounded-md bg-indigo-600 px-2 py-1 font-semibold text-white">
                      Worker
                    </Link>
                    <Link href={`/supervisor?mission_id=${mission.mission_id}`} className="rounded-md bg-slate-700 px-2 py-1 font-semibold text-white">
                      Review
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
