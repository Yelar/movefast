"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import GuardrailsPanel from "@/components/GuardrailsPanel";
import NavLinks from "@/components/NavLinks";
import { DEMO_SCENARIOS, DemoScenario } from "@/lib/constants";
import { loadActiveSessionId, loadSessionLocal, saveSessionLocal } from "@/lib/client-storage";
import { isRtl, t } from "@/lib/i18n";
import { GuidanceResponse, Session, VisionAnalysis } from "@/lib/types";
import { normalizeVoiceCommand, listen, speak } from "@/lib/voice-adapter";
import { makeId, nowIso } from "@/lib/utils";

const SCENARIO_KEY = "field_guidance_scenario";

export default function WorkerPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sessionParam] = useState<string | null>(() =>
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("session_id"),
  );

  const [session, setSession] = useState<Session | null>(null);
  const [analysis, setAnalysis] = useState<VisionAnalysis | null>(null);
  const [guidance, setGuidance] = useState<GuidanceResponse | null>(null);
  const [scenario, setScenario] = useState<DemoScenario>(() => {
    if (typeof window === "undefined") return "water_meter_good";
    const storedScenario = localStorage.getItem(SCENARIO_KEY) as DemoScenario | null;
    return storedScenario && DEMO_SCENARIOS.includes(storedScenario)
      ? storedScenario
      : "water_meter_good";
  });
  const [capturedFrame, setCapturedFrame] = useState<string>("");
  const [cameraReady, setCameraReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);

  const lang = session?.language ?? "en";
  const dir = useMemo(() => (isRtl(lang) ? "rtl" : "ltr"), [lang]);

  useEffect(() => {
    const sessionId = sessionParam || loadActiveSessionId();
    if (!sessionId) return;

    const local = loadSessionLocal(sessionId);
    if (local) setSession(local);

    fetch(`/api/session/${sessionId}`)
      .then((res) => res.json())
      .then((payload: { session?: Session }) => {
        if (!payload.session) return;
        const merged = {
          ...payload.session,
          evidence: local?.evidence ?? payload.session.evidence,
          logs: local?.logs ?? payload.session.logs,
        };
        setSession(merged);
        saveSessionLocal(merged);
      })
      .catch(() => undefined);
  }, [sessionParam]);

  useEffect(() => {
    const videoElement = videoRef.current;
    return () => {
      const stream = videoElement?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function persist(next: Session) {
    setSession(next);
    saveSessionLocal(next);
  }

  async function startCamera() {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
      },
      audio: false,
    });

    if (!videoRef.current) return;
    videoRef.current.srcObject = stream;
    await videoRef.current.play();
    setCameraReady(true);
  }

  function captureStill() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const frame = canvas.toDataURL("image/jpeg", 0.85);
    setCapturedFrame(frame);
  }

  async function analyzeAndGuide(action: "next" | "repeat" | "confirm" | "retake") {
    if (!session) return;
    setLoading(true);
    try {
      localStorage.setItem(SCENARIO_KEY, scenario);
      const visionRes = await fetch("/api/vision/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario, mode: "mock" }),
      });
      const visionPayload = (await visionRes.json()) as { analysis: VisionAnalysis };
      setAnalysis(visionPayload.analysis);

      await fetch("/api/sop/select", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: session.session_id,
          asset_type: visionPayload.analysis.asset_type,
        }),
      });

      const guideRes = await fetch("/api/guidance/next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: session.session_id,
          latest_analysis: visionPayload.analysis,
          user_action: action,
        }),
      });

      const guidePayload = (await guideRes.json()) as {
        guidance: GuidanceResponse;
        session: Session;
      };

      const mergedSession = {
        ...guidePayload.session,
        evidence: session.evidence,
        logs: [...session.logs, ...guidePayload.session.logs.slice(session.logs.length)],
      };

      persist(mergedSession);
      setGuidance(guidePayload.guidance);
    } finally {
      setLoading(false);
    }
  }

  function addEvidence() {
    if (!session || !capturedFrame) return;
    const stepId = guidance?.step.step_id ?? session.current_step_id ?? "unknown_step";
    const labels = [
      ...(analysis?.components.filter((c) => c.present).map((c) => c.label) ?? []),
      ...(analysis?.kit_items.filter((k) => k.present).map((k) => k.label) ?? []),
    ];

    const next: Session = {
      ...session,
      evidence: [
        ...session.evidence,
        {
          evidence_id: makeId("evidence"),
          step_id: stepId,
          type: "photo",
          data_url: capturedFrame,
          labels,
          captured_at: nowIso(),
        },
      ],
      logs: [
        ...session.logs,
        {
          event_id: makeId("log"),
          type: "EVIDENCE_CAPTURED",
          ts: nowIso(),
          message: {
            ar: "تم حفظ صورة الدليل محلياً",
            en: "Evidence photo saved locally",
          },
          payload: { step_id: stepId, labels },
        },
      ],
    };

    persist(next);
  }

  async function handleVoiceCommand() {
    if (!session) return;
    setVoiceBusy(true);
    try {
      const heard = await listen(lang);
      const command = normalizeVoiceCommand(heard.text, lang);
      if (command) {
        await analyzeAndGuide(command);
      }
    } finally {
      setVoiceBusy(false);
    }
  }

  async function speakCurrentStep() {
    if (!guidance) return;
    await speak(`${guidance.step.title}. ${guidance.step.instructions}`, lang);
  }

  if (!session) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-8">
        <div className="card p-6 text-sm text-slate-700">
          <p>No active session found.</p>
          <Link href="/" className="mt-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white">
            Go Home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main dir={dir} className={`mx-auto w-full max-w-4xl space-y-4 px-4 py-5 sm:px-6 ${lang === "ar" ? "font-ar" : ""}`}>
      <section className="card space-y-4 p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t("worker_flow", lang)}</h1>
            <p className="text-xs text-slate-600">Session: {session.session_id}</p>
          </div>
          <NavLinks lang={lang} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="card overflow-hidden p-2">
            <video ref={videoRef} className="aspect-[4/3] w-full rounded-lg bg-slate-900 object-cover" playsInline muted />
            <canvas ref={canvasRef} className="hidden" />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={startCamera}
                className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white"
              >
                {cameraReady ? "Camera On" : "Start Camera"}
              </button>
              <button
                type="button"
                onClick={captureStill}
                className="rounded-lg bg-cyan-700 px-3 py-2 text-sm font-semibold text-white"
              >
                {t("capture_frame", lang)}
              </button>
            </div>
          </div>

          <div className="card p-3">
            <label className="text-xs font-semibold text-slate-600">{t("scenario", lang)}</label>
            <select
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              value={scenario}
              onChange={(e) => setScenario(e.target.value as DemoScenario)}
            >
              {DEMO_SCENARIOS.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>

            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <button
                type="button"
                disabled={loading}
                onClick={() => analyzeAndGuide("next")}
                className="rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white disabled:opacity-60"
              >
                {t("next", lang)}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => analyzeAndGuide("repeat")}
                className="rounded-lg bg-slate-600 px-3 py-2 font-semibold text-white disabled:opacity-60"
              >
                {t("repeat", lang)}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => analyzeAndGuide("confirm")}
                className="rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white disabled:opacity-60"
              >
                {t("done", lang)}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => analyzeAndGuide("retake")}
                className="rounded-lg bg-amber-600 px-3 py-2 font-semibold text-white disabled:opacity-60"
              >
                {t("retake", lang)}
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 text-sm">
              <button
                type="button"
                onClick={handleVoiceCommand}
                disabled={voiceBusy}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-800"
              >
                {voiceBusy ? "Listening..." : "Voice Command"}
              </button>
              <button
                type="button"
                onClick={speakCurrentStep}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-800"
              >
                Speak Step
              </button>
              <button
                type="button"
                onClick={addEvidence}
                disabled={!capturedFrame}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-semibold text-emerald-800 disabled:opacity-60"
              >
                Add Evidence Photo
              </button>
            </div>
          </div>
        </div>

        {capturedFrame ? (
          <div className="card p-2">
            <Image
              src={capturedFrame}
              alt="Captured evidence frame"
              width={1200}
              height={900}
              className="h-auto w-full rounded-lg object-cover"
              unoptimized
            />
          </div>
        ) : null}

        {guidance ? (
          <section className="card space-y-3 p-4 text-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">{guidance.step.title}</h2>
              {guidance.blocked ? (
                <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-semibold text-red-700">
                  {t("blocked", lang)}
                </span>
              ) : null}
            </div>
            <p className="text-slate-700">{guidance.step.instructions}</p>
            <p className="text-xs text-slate-600">Look for: {guidance.step.look_for}</p>
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">{guidance.step.safety_notes}</p>
            {guidance.block_reason ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{guidance.block_reason}</p>
            ) : null}

            <div>
              <h3 className="text-xs font-semibold text-slate-700">Kit Checklist</h3>
              <div className="mt-1 grid gap-1 text-xs">
                {guidance.kit_checklist.map((kit) => (
                  <div key={`${kit.label}-${kit.required}`} className="flex items-center justify-between rounded-md border border-slate-200 px-2 py-1">
                    <span>
                      {kit.label}
                      {kit.required ? " *" : ""}
                    </span>
                    <span className={kit.present ? "text-emerald-700" : "text-rose-700"}>
                      {kit.present ? "present" : "missing"} ({kit.confidence.toFixed(2)})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {analysis ? (
          <section className="card p-4 text-xs text-slate-700">
            <p>
              Asset: <strong>{analysis.asset_type}</strong> (conf {analysis.asset_confidence.toFixed(2)})
            </p>
            <p>Risk flags: {analysis.risk_flags.join(", ") || "none"}</p>
            <p>Notes: {analysis.notes}</p>
          </section>
        ) : null}

        <GuardrailsPanel lang={lang} />
      </section>
    </main>
  );
}
