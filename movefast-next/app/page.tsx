"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import GuardrailsPanel from "@/components/GuardrailsPanel";
import NavLinks from "@/components/NavLinks";
import { DEMO_SCENARIOS, DemoScenario } from "@/lib/constants";
import { listSessionsLocal, saveSessionLocal } from "@/lib/client-storage";
import { isRtl, t } from "@/lib/i18n";
import { Language, Session } from "@/lib/types";

const SCENARIO_KEY = "field_guidance_scenario";

export default function HomePage() {
  const router = useRouter();
  const [language, setLanguage] = useState<Language>("en");
  const [scenario, setScenario] = useState<DemoScenario>(() => {
    if (typeof window === "undefined") return "water_meter_good";
    const storedScenario = localStorage.getItem(SCENARIO_KEY) as DemoScenario | null;
    return storedScenario && DEMO_SCENARIOS.includes(storedScenario)
      ? storedScenario
      : "water_meter_good";
  });
  const [siteId, setSiteId] = useState("SITE-001");
  const [workerId, setWorkerId] = useState("WORKER-001");
  const [isCreating, setIsCreating] = useState(false);
  const [recentSessions] = useState<Session[]>(() =>
    typeof window === "undefined" ? [] : listSessionsLocal().slice(-3).reverse(),
  );

  const dir = useMemo(() => (isRtl(language) ? "rtl" : "ltr"), [language]);

  async function createSession() {
    setIsCreating(true);
    try {
      const response = await fetch("/api/session/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          site_id: siteId,
          worker_id: workerId,
          asset_type: "unknown",
        }),
      });

      const payload = (await response.json()) as { session: Session };
      if (!payload.session?.session_id) return;

      saveSessionLocal(payload.session);
      localStorage.setItem(SCENARIO_KEY, scenario);
      router.push(`/worker?session_id=${payload.session.session_id}`);
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <main dir={dir} className={`mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 ${language === "ar" ? "font-ar" : ""}`}>
      <div className="card space-y-5 p-5 sm:p-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t("app_title", language)}</h1>
            <p className="text-sm text-slate-600">{t("app_subtitle", language)}</p>
          </div>
          <NavLinks lang={language} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="card p-3 text-sm">
            <span className="mb-2 block font-medium text-slate-700">{t("language", language)}</span>
            <select
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
            >
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
          </label>

          <label className="card p-3 text-sm">
            <span className="mb-2 block font-medium text-slate-700">{t("scenario", language)}</span>
            <select
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              value={scenario}
              onChange={(e) => setScenario(e.target.value as DemoScenario)}
            >
              {DEMO_SCENARIOS.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </label>

          <label className="card p-3 text-sm">
            <span className="mb-2 block font-medium text-slate-700">Site ID</span>
            <input
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
          </label>

          <label className="card p-3 text-sm">
            <span className="mb-2 block font-medium text-slate-700">Worker ID</span>
            <input
              value={workerId}
              onChange={(e) => setWorkerId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={createSession}
            disabled={isCreating}
            className="rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {isCreating ? "..." : t("start_session", language)}
          </button>
          <Link
            href="/demo"
            className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-center font-semibold text-slate-700 transition hover:border-slate-400"
          >
            {t("open_demo", language)}
          </Link>
        </div>

        <div className="card p-3 text-xs text-slate-700">
          <p>- {t("no_video_storage", language)}</p>
          <p>- {t("risk_notice", language)}</p>
        </div>

        <GuardrailsPanel lang={language} />

        <section className="card p-4">
          <h2 className="mb-2 text-sm font-semibold text-slate-800">Recent Sessions</h2>
          {recentSessions.length === 0 ? (
            <p className="text-xs text-slate-500">No local sessions yet.</p>
          ) : (
            <div className="space-y-2">
              {recentSessions.map((session) => (
                <div key={session.session_id} className="flex items-center justify-between rounded-lg border border-slate-200 p-2 text-xs">
                  <div>
                    <p className="font-medium text-slate-800">{session.session_id}</p>
                    <p className="text-slate-500">
                      {session.asset_type} - {session.language}
                    </p>
                  </div>
                  <Link
                    href={`/worker?session_id=${session.session_id}`}
                    className="rounded-md bg-slate-100 px-3 py-1 font-medium text-slate-700"
                  >
                    {t("open_worker", language)}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
