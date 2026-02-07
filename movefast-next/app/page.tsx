"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";

import {
  getMissionStorageSnapshot,
  subscribeMissionStorage,
} from "@/lib/mission-client-storage";
import { MissionSession } from "@/lib/mission-types";

export default function HomePage() {
  const missionSnapshot = useSyncExternalStore(
    subscribeMissionStorage,
    getMissionStorageSnapshot,
    () => "{}",
  );

  const missions = useMemo<MissionSession[]>(() => {
    try {
      const parsed = JSON.parse(missionSnapshot) as Record<string, MissionSession>;
      return Object.values(parsed)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 5);
    } catch {
      return [];
    }
  }, [missionSnapshot]);

  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-8 sm:px-6">
      <section className="card space-y-6 p-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Field Guidance AI</h1>
          <p className="mt-1 text-sm text-slate-600">
            {"Supervisor prompt -> worker camera -> realtime CV annotations -> AI walkthrough -> Uplift voice."}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/supervisor"
            className="rounded-xl bg-emerald-600 px-4 py-3 text-center font-semibold text-white"
          >
            Supervisor Setup
          </Link>
          <Link
            href="/worker"
            className="rounded-xl bg-indigo-600 px-4 py-3 text-center font-semibold text-white"
          >
            Worker Walkthrough
          </Link>
        </div>

        <section className="card p-4">
          <h2 className="text-sm font-semibold text-slate-800">Recent Missions</h2>
          {missions.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">No missions created yet.</p>
          ) : (
            <div className="mt-2 space-y-2 text-xs">
              {missions.map((m) => (
                <div key={m.mission_id} className="rounded-lg border border-slate-200 p-2">
                  <p className="font-semibold text-slate-800">{m.mission_id}</p>
                  <p className="text-slate-500">Lang: {m.language}</p>
                  <p className="line-clamp-2 text-slate-700">{m.supervisor_prompt}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
