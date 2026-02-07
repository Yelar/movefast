"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import NavLinks from "@/components/NavLinks";
import { DEMO_SCENARIOS, DemoScenario } from "@/lib/constants";
import { loadActiveSessionId } from "@/lib/client-storage";
import { VisionAnalysis } from "@/lib/types";

const SCENARIO_KEY = "field_guidance_scenario";

export default function DemoPage() {
  const router = useRouter();
  const [scenario, setScenario] = useState<DemoScenario>(() => {
    if (typeof window === "undefined") return "water_meter_good";
    const saved = localStorage.getItem(SCENARIO_KEY) as DemoScenario | null;
    return saved && DEMO_SCENARIOS.includes(saved) ? saved : "water_meter_good";
  });
  const [analysis, setAnalysis] = useState<VisionAnalysis | null>(null);
  const [activeSessionId] = useState<string | null>(() =>
    typeof window === "undefined" ? null : loadActiveSessionId(),
  );

  async function runScenario() {
    localStorage.setItem(SCENARIO_KEY, scenario);
    const response = await fetch("/api/vision/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scenario, mode: "mock" }),
    });

    const payload = (await response.json()) as { analysis: VisionAnalysis };
    setAnalysis(payload.analysis);
  }

  function openWorkerWithScenario() {
    localStorage.setItem(SCENARIO_KEY, scenario);
    if (activeSessionId) {
      router.push(`/worker?session_id=${activeSessionId}`);
      return;
    }
    router.push("/");
  }

  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 px-4 py-5 sm:px-6">
      <section className="card space-y-4 p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Demo Helper</h1>
            <p className="text-sm text-slate-600">Simulate deterministic vision outputs in under 2 minutes.</p>
          </div>
          <NavLinks lang="en" />
        </div>

        <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
          <select
            value={scenario}
            onChange={(e) => setScenario(e.target.value as DemoScenario)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {DEMO_SCENARIOS.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={runScenario}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Simulate
          </button>

          <button
            type="button"
            onClick={openWorkerWithScenario}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Open Worker
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="card p-3 text-sm">
            <h2 className="font-semibold text-slate-900">Scenario Notes</h2>
            <ul className="mt-2 space-y-1 text-xs text-slate-700">
              <li>- `extinguisher_low_confidence` demonstrates confidence block (&lt; 0.65).</li>
              <li>- `electrical_panel_hazard` demonstrates escalation guardrail.</li>
              <li>- `water_meter_missing_seal` demonstrates component gap with safe next steps.</li>
            </ul>
            <p className="mt-2 text-xs text-slate-500">
              Active session: {activeSessionId ?? "none"}. Start from <Link href="/" className="text-blue-700">Home</Link> if missing.
            </p>
          </div>

          <div className="card p-3 text-xs">
            <h2 className="mb-2 text-sm font-semibold text-slate-900">VisionAnalysis JSON</h2>
            <pre className="max-h-72 overflow-auto rounded-lg bg-slate-50 p-2">
              {analysis ? JSON.stringify(analysis, null, 2) : "Run simulation to view JSON output."}
            </pre>
          </div>
        </div>
      </section>
    </main>
  );
}
