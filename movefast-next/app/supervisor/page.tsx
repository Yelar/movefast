"use client";

import Image from "next/image";
import { useMemo, useState } from "react";

import GuardrailsPanel from "@/components/GuardrailsPanel";
import NavLinks from "@/components/NavLinks";
import { loadActiveSessionId, loadSessionLocal } from "@/lib/client-storage";
import { isRtl, t } from "@/lib/i18n";
import { ReportOutput, Session } from "@/lib/types";

export default function SupervisorPage() {
  const [sessionId, setSessionId] = useState(() =>
    typeof window === "undefined" ? "" : (loadActiveSessionId() ?? ""),
  );
  const [session, setSession] = useState<Session | null>(() =>
    typeof window === "undefined"
      ? null
      : (() => {
          const active = loadActiveSessionId();
          return active ? loadSessionLocal(active) : null;
        })(),
  );
  const [report, setReport] = useState<ReportOutput | null>(null);
  const [busy, setBusy] = useState(false);

  const lang = session?.language ?? "en";
  const dir = useMemo(() => (isRtl(lang) ? "rtl" : "ltr"), [lang]);

  function loadSession() {
    if (!sessionId) return;
    const local = loadSessionLocal(sessionId);
    setSession(local ?? null);
  }

  async function generateReport() {
    if (!session) return;
    setBusy(true);
    try {
      const response = await fetch("/api/report/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client_session: session }),
      });

      const payload = (await response.json()) as { report: ReportOutput };
      setReport(payload.report);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir={dir} className={`mx-auto w-full max-w-5xl space-y-4 px-4 py-5 sm:px-6 ${lang === "ar" ? "font-ar" : ""}`}>
      <section className="card space-y-4 p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t("supervisor_report", lang)}</h1>
            <p className="text-xs text-slate-600">Local case review + exportable JSON report</p>
          </div>
          <NavLinks lang={lang} />
        </div>

        <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
          <input
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
            placeholder="session_id"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={loadSession}
            className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white"
          >
            {t("load_session", lang)}
          </button>
          <button
            type="button"
            onClick={generateReport}
            disabled={!session || busy}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? "..." : t("generate_report", lang)}
          </button>
        </div>

        {!session ? (
          <p className="text-sm text-slate-500">No local session loaded.</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card space-y-2 p-4 text-sm">
              <h2 className="font-semibold text-slate-900">Case Summary</h2>
              <p>Session: {session.session_id}</p>
              <p>Site: {session.site_id}</p>
              <p>Worker: {session.worker_id}</p>
              <p>
                Asset: {session.asset_type} ({session.asset_confidence.toFixed(2)})
              </p>
              <p>SOP: {session.sop_id ?? "none"}</p>
            </section>

            <section className="card space-y-2 p-4 text-sm">
              <h2 className="font-semibold text-slate-900">Steps</h2>
              {session.steps.length === 0 ? (
                <p className="text-slate-500">No step events yet.</p>
              ) : (
                session.steps.map((step) => (
                  <div key={`${step.step_id}-${step.suggested_at}`} className="rounded-lg border border-slate-200 p-2">
                    <p className="font-medium">{step.step_id}</p>
                    <p>Result: {step.result}</p>
                    <p>Suggested: {new Date(step.suggested_at).toLocaleString()}</p>
                    {step.confirmed_at ? <p>Confirmed: {new Date(step.confirmed_at).toLocaleString()}</p> : null}
                    {step.notes ? <p className="text-xs text-slate-500">{step.notes}</p> : null}
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {session?.evidence.length ? (
          <section className="card p-4">
            <h2 className="mb-2 text-sm font-semibold text-slate-900">
              {t("evidence", lang)} ({session.evidence.length})
            </h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {session.evidence.map((item) => (
                <div key={item.evidence_id} className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-1">
                  <Image
                    src={item.data_url}
                    alt={`evidence-${item.evidence_id}`}
                    width={400}
                    height={300}
                    className="h-24 w-full rounded object-cover"
                    unoptimized
                  />
                  <p className="mt-1 truncate text-[10px] text-slate-600">{item.step_id}</p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section className="card p-4">
          <h2 className="mb-2 text-sm font-semibold text-slate-900">{t("logs_timeline", lang)}</h2>
          {!session?.logs.length ? (
            <p className="text-xs text-slate-500">No logs yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {session.logs.map((log) => (
                <div key={log.event_id} className="rounded-lg border border-slate-200 p-2">
                  <p className="font-semibold text-slate-800">{log.type}</p>
                  <p className="text-slate-500">{new Date(log.ts).toLocaleString()}</p>
                  <p className="text-slate-700">{log.message[lang]}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {report ? (
          <section className="card space-y-2 p-4 text-sm">
            <h2 className="font-semibold text-slate-900">Generated Report</h2>
            <p>{report.summary.en}</p>
            <p className="font-ar">{report.summary.ar}</p>
            <p>Evidence count: {report.evidence_count}</p>
            <p>Risk flags: {report.risk_flags.join(", ") || "none"}</p>
            <div className="rounded-lg bg-slate-50 p-2 text-xs">
              <pre className="overflow-auto whitespace-pre-wrap break-all">
                {JSON.stringify(report, null, 2)}
              </pre>
            </div>
          </section>
        ) : null}

        <GuardrailsPanel lang={lang} />
      </section>
    </main>
  );
}
