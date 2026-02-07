"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { detectSalientRegions, drawAnnotations } from "@/lib/cv-annotations";
import {
  getActiveMissionId,
  getMissionLocal,
  saveMissionLocal,
} from "@/lib/mission-client-storage";
import {
  AnnotationBox,
  FrameInsight,
  MissionSession,
  WorkerLanguage,
} from "@/lib/mission-types";
import { isRtlLanguage } from "@/lib/multilang";

function cameraFailureMessage(error: unknown): string {
  if (!(error instanceof Error)) return "Camera start failed.";
  const name = (error as Error & { name?: string }).name ?? "Error";

  if (name === "NotAllowedError") {
    return "Camera permission denied. Allow camera access in browser settings and retry.";
  }
  if (name === "NotFoundError") {
    return "No camera device found on this phone.";
  }
  if (name === "NotReadableError") {
    return "Camera is busy in another app. Close other camera apps and retry.";
  }
  if (name === "OverconstrainedError") {
    return "Requested camera mode is unsupported. Retrying with fallback mode.";
  }
  if (name === "SecurityError") {
    return "Camera requires HTTPS on mobile. Open this app over HTTPS.";
  }

  return `${name}: ${error.message}`;
}

function languageLabel(language: WorkerLanguage): string {
  if (language === "ar") return "العربية";
  if (language === "hi") return "हिन्दी";
  if (language === "ur") return "اردو";
  if (language === "tl") return "Tagalog";
  return "English";
}

export default function WorkerPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const analysisRef = useRef<HTMLCanvasElement | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const cvLoopRef = useRef<number | null>(null);
  const frameLoopRef = useRef<number | null>(null);
  const frameCounterRef = useRef(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const audioOutputRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioUrlRef = useRef<string | null>(null);
  const lastSpokenTextRef = useRef("");

  const latestKeyframeRef = useRef("");
  const frameBusyRef = useRef(false);
  const annotationsRef = useRef<AnnotationBox[]>([]);
  const latestInsightRef = useRef<FrameInsight | null>(null);

  const [isHydrated, setIsHydrated] = useState(false);
  const [manualMissionId, setManualMissionId] = useState("");
  const [missionId, setMissionId] = useState<string | null>(null);
  const [mission, setMission] = useState<MissionSession | null>(null);

  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isSessionRunning, setIsSessionRunning] = useState(false);
  const [isFrameBusy, setIsFrameBusy] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isAsking, setIsAsking] = useState(false);

  const [cameraHint, setCameraHint] = useState("");
  const [status, setStatus] = useState("Idle");
  const [annotations, setAnnotations] = useState<AnnotationBox[]>([]);
  const [latestInsight, setLatestInsight] = useState<FrameInsight | null>(null);

  const [latestTranscript, setLatestTranscript] = useState("");
  const [latestAnswer, setLatestAnswer] = useState("");
  const [latestFollowup, setLatestFollowup] = useState("");
  const [questionDraft, setQuestionDraft] = useState("");

  const [finalSummary, setFinalSummary] = useState("");

  const lang = mission?.language ?? "en";
  const dir = useMemo(() => (isRtlLanguage(lang) ? "rtl" : "ltr"), [lang]);

  useEffect(() => {
    setIsHydrated(true);

    const fromUrl = new URLSearchParams(window.location.search).get("mission_id");
    const resolvedMissionId = fromUrl || getActiveMissionId();

    setMissionId(resolvedMissionId);
    if (resolvedMissionId) {
      const local = getMissionLocal(resolvedMissionId);
      if (local) {
        setMission(local);
        setLatestInsight(local.frame_insights[local.frame_insights.length - 1] ?? null);
      }
    }
  }, []);

  useEffect(() => {
    if (!missionId) return;

    fetch(`/api/mission/${missionId}`)
      .then((res) => res.json())
      .then((payload: { mission?: MissionSession }) => {
        if (!payload.mission) return;
        setMission(payload.mission);
        setLatestInsight(payload.mission.frame_insights[payload.mission.frame_insights.length - 1] ?? null);
        saveMissionLocal(payload.mission);
      })
      .catch(() => undefined);
  }, [missionId]);

  useEffect(() => {
    latestInsightRef.current = latestInsight;
  }, [latestInsight]);

  useEffect(() => {
    return () => {
      stopRealtimeLoops();
      stopCameraStream();
      stopRecorderStream();
      stopAudioPlayback();
    };
  }, []);

  function stopRealtimeLoops() {
    if (cvLoopRef.current) {
      window.clearInterval(cvLoopRef.current);
      cvLoopRef.current = null;
    }
    if (frameLoopRef.current) {
      window.clearInterval(frameLoopRef.current);
      frameLoopRef.current = null;
    }
    setIsSessionRunning(false);
  }

  function stopCameraStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setIsCameraReady(false);
  }

  function stopRecorderStream() {
    audioStreamRef.current?.getTracks().forEach((track) => track.stop());
    audioStreamRef.current = null;
  }

  function stopAudioPlayback() {
    if (audioOutputRef.current) {
      audioOutputRef.current.pause();
      audioOutputRef.current = null;
    }
    if (activeAudioUrlRef.current) {
      URL.revokeObjectURL(activeAudioUrlRef.current);
      activeAudioUrlRef.current = null;
    }
  }

  function missionSeedPayload() {
    if (!mission) return undefined;
    return {
      mission_id: mission.mission_id,
      supervisor_prompt: mission.supervisor_prompt,
      language: mission.language,
      site_id: mission.site_id,
      worker_id: mission.worker_id,
      created_at: mission.created_at,
      updated_at: mission.updated_at,
      session_state: mission.session_state,
    };
  }

  async function playUpliftVoice(text: string, force = false) {
    const normalized = text.trim();
    if (!normalized) return;
    if (!force && normalized === lastSpokenTextRef.current) return;
    lastSpokenTextRef.current = normalized;

    const res = await fetch("/api/uplift/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: normalized, language: lang }),
    });

    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus(payload.error ?? "Uplift TTS failed");
      return;
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);

    stopAudioPlayback();

    const audio = new Audio(url);
    audioOutputRef.current = audio;
    activeAudioUrlRef.current = url;
    audio.onended = () => {
      if (activeAudioUrlRef.current) {
        URL.revokeObjectURL(activeAudioUrlRef.current);
        activeAudioUrlRef.current = null;
      }
    };

    await audio.play().catch(() => undefined);
  }

  async function startCamera() {
    if (
      typeof window !== "undefined" &&
      !window.isSecureContext &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
    ) {
      setStatus("Camera blocked on insecure origin.");
      setCameraHint("Open this app with HTTPS from your phone. Camera APIs are blocked on HTTP.");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("Camera API unavailable on this browser.");
      setCameraHint("Use an updated Safari/Chrome mobile browser.");
      return;
    }

    stopCameraStream();

    const constraints: MediaStreamConstraints[] = [
      { video: { facingMode: { exact: "environment" } }, audio: false },
      { video: { facingMode: { ideal: "environment" } }, audio: false },
      { video: true, audio: false },
    ];

    try {
      let stream: MediaStream | null = null;
      let lastError: unknown = null;

      for (const constraint of constraints) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraint);
          break;
        } catch (error) {
          lastError = error;
        }
      }

      if (!stream) throw lastError ?? new Error("Unable to initialize camera stream");

      const video = videoRef.current;
      if (!video) return;

      streamRef.current = stream;
      video.srcObject = stream;
      video.muted = true;
      video.autoplay = true;
      video.playsInline = true;
      video.setAttribute("playsinline", "true");
      video.setAttribute("webkit-playsinline", "true");

      if (video.readyState < 2) {
        await new Promise<void>((resolve) => {
          const onLoadedMetadata = () => {
            video.removeEventListener("loadedmetadata", onLoadedMetadata);
            resolve();
          };

          video.addEventListener("loadedmetadata", onLoadedMetadata);
          window.setTimeout(() => {
            video.removeEventListener("loadedmetadata", onLoadedMetadata);
            resolve();
          }, 1500);
        });
      }

      await video.play();
      setIsCameraReady(true);
      setCameraHint("");
      setStatus("Camera ready.");
    } catch (error) {
      setStatus(cameraFailureMessage(error));
      setCameraHint(
        "If on phone: allow camera permission and verify URL starts with https://",
      );
    }
  }

  function runCvTick() {
    const video = videoRef.current;
    const analysisCanvas = analysisRef.current;
    const overlayCanvas = overlayRef.current;
    if (!video || !analysisCanvas || !overlayCanvas) return;
    if (!video.videoWidth || !video.videoHeight) return;

    const frameW = video.videoWidth;
    const frameH = video.videoHeight;

    overlayCanvas.width = frameW;
    overlayCanvas.height = frameH;

    const analysisW = 360;
    const analysisH = Math.round((frameH / frameW) * analysisW);
    analysisCanvas.width = analysisW;
    analysisCanvas.height = analysisH;

    const analysisCtx = analysisCanvas.getContext("2d");
    const overlayCtx = overlayCanvas.getContext("2d");
    if (!analysisCtx || !overlayCtx) return;

    analysisCtx.drawImage(video, 0, 0, analysisW, analysisH);
    const boxes = detectSalientRegions(analysisCtx, analysisW, analysisH);

    annotationsRef.current = boxes;
    setAnnotations(boxes);

    const labels = latestInsightRef.current?.objects
      ?.map((obj) => `${obj.name}: ${obj.condition}`)
      ?.slice(0, boxes.length);

    drawAnnotations(overlayCtx, frameW, frameH, boxes, labels);

    frameCounterRef.current += 1;
    if (frameCounterRef.current % 10 === 0) {
      latestKeyframeRef.current = analysisCanvas.toDataURL("image/jpeg", 0.72);
    }
  }

  async function analyzeFrame() {
    if (!mission) return;
    if (!latestKeyframeRef.current.startsWith("data:image/")) return;
    if (frameBusyRef.current) return;

    frameBusyRef.current = true;
    setIsFrameBusy(true);

    try {
      const res = await fetch("/api/walkthrough/frame", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mission_id: mission.mission_id,
          annotations: annotationsRef.current,
          keyframe: latestKeyframeRef.current,
          mission_seed: missionSeedPayload(),
        }),
      });

      const payload = (await res.json()) as {
        insight?: FrameInsight;
        mission?: MissionSession;
        error?: string;
      };

      if (!res.ok || !payload.insight || !payload.mission) {
        setStatus(payload.error ?? "Frame analysis failed");
        return;
      }

      setLatestInsight(payload.insight);
      setMission(payload.mission);
      saveMissionLocal(payload.mission);

      const labelText = payload.insight.objects
        .slice(0, 3)
        .map((obj) => obj.name)
        .join(", ");

      setStatus(
        labelText
          ? `Qwen-VL updated: ${labelText}`
          : "Qwen-VL updated frame context.",
      );
    } finally {
      frameBusyRef.current = false;
      setIsFrameBusy(false);
    }
  }

  async function startSession() {
    if (!mission) return;

    if (!isCameraReady) {
      await startCamera();
    }

    if (cvLoopRef.current) {
      window.clearInterval(cvLoopRef.current);
      cvLoopRef.current = null;
    }
    if (frameLoopRef.current) {
      window.clearInterval(frameLoopRef.current);
      frameLoopRef.current = null;
    }

    runCvTick();
    await analyzeFrame();

    cvLoopRef.current = window.setInterval(runCvTick, 300);
    frameLoopRef.current = window.setInterval(analyzeFrame, 5000);

    setIsSessionRunning(true);
    setStatus("AI session active. Frame context updates every 5 seconds.");

    await playUpliftVoice(
      `AI session started. Objective: ${mission.supervisor_prompt}. Keep the target centered in camera view.`,
      true,
    );
  }

  function stopSession() {
    stopRealtimeLoops();
    setStatus("AI session paused.");
  }

  async function askQuestion(workerQuestion: string) {
    if (!mission) return;
    const normalized = workerQuestion.trim();
    if (!normalized) return;

    setIsAsking(true);

    try {
      const res = await fetch("/api/walkthrough/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mission_id: mission.mission_id,
          worker_question: normalized,
          keyframe: latestKeyframeRef.current,
          mission_seed: missionSeedPayload(),
        }),
      });

      const payload = (await res.json()) as {
        answer?: string;
        followup_hint?: string;
        mission?: MissionSession;
        error?: string;
      };

      if (!res.ok || !payload.answer || !payload.followup_hint) {
        setStatus(payload.error ?? "Question answering failed");
        return;
      }

      setLatestAnswer(payload.answer);
      setLatestFollowup(payload.followup_hint);
      if (payload.mission) {
        setMission(payload.mission);
        saveMissionLocal(payload.mission);
      }

      setStatus("Question answered.");
      await playUpliftVoice(`${payload.answer}. ${payload.followup_hint}`, true);
    } finally {
      setIsAsking(false);
    }
  }

  async function toggleMic() {
    if (!isRecording) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        audioStreamRef.current = stream;

        if (typeof MediaRecorder === "undefined") {
          setStatus("Voice recording is not supported on this browser.");
          stopRecorderStream();
          return;
        }

        const mimeCandidates = [
          "audio/webm;codecs=opus",
          "audio/webm",
          "audio/mp4",
          "audio/mpeg",
        ];

        const supportedMime = mimeCandidates.find((item) => MediaRecorder.isTypeSupported(item));
        const recorder = supportedMime
          ? new MediaRecorder(stream, { mimeType: supportedMime })
          : new MediaRecorder(stream);

        mediaRecorderRef.current = recorder;
        audioChunksRef.current = [];

        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = async () => {
          const blobType = supportedMime ?? "audio/webm";
          const extension = blobType.includes("mp4")
            ? "m4a"
            : blobType.includes("mpeg")
              ? "mp3"
              : "webm";

          const blob = new Blob(audioChunksRef.current, { type: blobType });
          const form = new FormData();
          form.append("audio", blob, `worker_audio.${extension}`);
          form.append("language", lang);

          const res = await fetch("/api/uplift/stt", {
            method: "POST",
            body: form,
          });

          const payload = (await res.json()) as { transcript?: string; error?: string };
          if (!res.ok || !payload.transcript?.trim()) {
            setStatus(payload.error ?? "Uplift STT failed");
            stopRecorderStream();
            return;
          }

          const transcript = payload.transcript.trim();
          setLatestTranscript(transcript);
          setStatus("Voice transcribed. Asking AI...");
          await askQuestion(transcript);
          stopRecorderStream();
        };

        recorder.start();
        setIsRecording(true);
        setStatus("Microphone ON. Ask your question, then press Mic OFF.");
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Unable to start recording");
      }
      return;
    }

    mediaRecorderRef.current?.stop();
    setIsRecording(false);
    setStatus("Microphone OFF. Processing voice with Uplift...");
  }

  async function submitTypedQuestion() {
    const question = questionDraft.trim();
    if (!question) return;
    setLatestTranscript(question);
    setQuestionDraft("");
    await askQuestion(question);
  }

  async function finalizeMission() {
    if (!mission) return;

    const res = await fetch("/api/walkthrough/finalize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mission_id: mission.mission_id,
        mission_seed: missionSeedPayload(),
      }),
    });

    const payload = (await res.json()) as {
      summary?: string;
      mission?: MissionSession;
      error?: string;
    };

    if (!res.ok || !payload.summary || !payload.mission) {
      setStatus(payload.error ?? "Finalize failed");
      return;
    }

    setMission(payload.mission);
    setFinalSummary(payload.summary);
    saveMissionLocal(payload.mission);
    setStatus("Mission finalized and report saved for supervisor.");
    await playUpliftVoice(payload.summary, true);
  }

  async function testVoice() {
    await playUpliftVoice("Uplift voice connection is healthy.", true);
  }

  function loadMissionFromManualId() {
    const normalized = manualMissionId.trim();
    if (!normalized) return;

    setMissionId(normalized);

    const local = getMissionLocal(normalized);
    if (local) {
      setMission(local);
      setLatestInsight(local.frame_insights[local.frame_insights.length - 1] ?? null);
      setStatus("Mission loaded from local storage.");
      return;
    }

    setMission(null);
    setStatus("Mission ID set. Fetching from server...");
  }

  if (!isHydrated) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8 sm:px-6">
        <section className="card p-5 text-sm">Loading worker workspace...</section>
      </main>
    );
  }

  if (!mission) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-8 sm:px-6">
        <section className="card space-y-4 p-6 text-sm">
          <h1 className="text-xl font-bold text-slate-900">Worker Workspace</h1>
          <p>No mission loaded. Create one in Supervisor or paste mission id below.</p>
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-600">Paste mission id from supervisor:</p>
            <div className="flex gap-2">
              <input
                value={manualMissionId}
                onChange={(e) => setManualMissionId(e.target.value)}
                placeholder="mission_xxx"
                className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
              <button
                type="button"
                onClick={loadMissionFromManualId}
                className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-semibold text-white"
              >
                Load
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/supervisor" className="rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white">
              Open Supervisor
            </Link>
            <Link href="/" className="rounded-lg bg-slate-100 px-3 py-2 font-semibold text-slate-700">
              Home
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main
      dir={dir}
      className={`mx-auto min-h-screen w-full max-w-6xl space-y-4 px-4 py-5 sm:px-6 ${isRtlLanguage(lang) ? "font-ar" : ""}`}
    >
      <section className="card space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Realtime Worker Copilot</h1>
            <p className="text-xs text-slate-600">Mission: {mission.mission_id}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
              {languageLabel(mission.language)}
            </span>
            <span className="rounded-full bg-indigo-100 px-3 py-1 font-medium text-indigo-700">
              State: {mission.session_state}
            </span>
            <Link href="/supervisor" className="rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white">
              Supervisor
            </Link>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Objective</p>
          <p className="mt-1 text-sm text-slate-800">{mission.supervisor_prompt}</p>
        </section>

        <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
          <section className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-slate-300 bg-slate-950 shadow-md">
              <video ref={videoRef} className="aspect-[4/3] w-full object-cover" playsInline muted />
              <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full" />
              <canvas ref={analysisRef} className="hidden" />
              <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-2 text-[11px]">
                <span className="rounded-md bg-black/65 px-2 py-1 font-medium text-emerald-300">
                  {isCameraReady ? "CAMERA READY" : "CAMERA OFF"}
                </span>
                <span className="rounded-md bg-black/65 px-2 py-1 font-medium text-cyan-200">
                  {isSessionRunning ? "AI SESSION LIVE" : "SESSION PAUSED"}
                </span>
                <span className="rounded-md bg-black/65 px-2 py-1 font-medium text-amber-200">
                  {isFrameBusy ? "ANALYZING" : "FRAME STABLE"}
                </span>
              </div>
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Live Visual Findings</p>
              {latestInsight ? (
                <>
                  <p className="mt-2 text-sm text-slate-700">{latestInsight.objective_progress}</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {latestInsight.objects.length === 0 ? (
                      <p className="text-xs text-slate-500">No objects identified yet.</p>
                    ) : (
                      latestInsight.objects.slice(0, 6).map((obj, index) => (
                        <div key={`${obj.name}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs">
                          <p className="font-semibold text-slate-800">{obj.name}</p>
                          <p className="text-slate-600">{obj.condition}</p>
                          <p className="text-slate-500">confidence: {Math.round(obj.confidence * 100)}%</p>
                        </div>
                      ))
                    )}
                  </div>
                  {latestInsight.hazards.length ? (
                    <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800">
                      <p className="font-semibold">Hazards flagged:</p>
                      <ul className="mt-1 space-y-1">
                        {latestInsight.hazards.slice(0, 4).map((hazard) => (
                          <li key={hazard}>• {hazard}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  Start AI session to send frame snapshots to Qwen-VL every 5 seconds.
                </p>
              )}
            </section>
          </section>

          <aside className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <button
                type="button"
                onClick={startCamera}
                className="rounded-xl bg-slate-800 px-3 py-2 font-semibold text-white"
              >
                Start Camera
              </button>
              <button
                type="button"
                onClick={isSessionRunning ? stopSession : startSession}
                className="rounded-xl bg-indigo-600 px-3 py-2 font-semibold text-white"
              >
                {isSessionRunning ? "Stop Session" : "Start AI Session"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-sm">
              <button
                type="button"
                onClick={toggleMic}
                className={`rounded-xl px-3 py-2 font-semibold text-white ${
                  isRecording ? "bg-rose-600" : "bg-teal-600"
                }`}
              >
                {isRecording ? "Mic OFF" : "Mic ON"}
              </button>
              <button
                type="button"
                onClick={finalizeMission}
                className="rounded-xl bg-emerald-600 px-3 py-2 font-semibold text-white"
              >
                Finish Session
              </button>
            </div>

            <button
              type="button"
              onClick={testVoice}
              className="w-full rounded-xl bg-violet-600 px-3 py-2 text-sm font-semibold text-white"
            >
              Test Uplift Voice
            </button>

            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-xs">
              <p className="font-semibold text-slate-800">Ask by text (fallback)</p>
              <textarea
                value={questionDraft}
                onChange={(e) => setQuestionDraft(e.target.value)}
                rows={3}
                placeholder="Type worker question..."
                className="mt-2 w-full rounded-lg border border-slate-300 px-2 py-1"
              />
              <button
                type="button"
                onClick={submitTypedQuestion}
                disabled={isAsking}
                className="mt-2 w-full rounded-lg bg-slate-800 px-3 py-2 font-semibold text-white disabled:opacity-60"
              >
                {isAsking ? "Asking..." : "Ask AI"}
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-xs">
              <p className="font-semibold text-slate-800">Voice Question Transcript</p>
              <p className="mt-1 text-slate-700">{latestTranscript || "No transcript yet."}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-xs">
              <p className="font-semibold text-slate-800">AI Answer</p>
              <p className="mt-1 text-slate-700">{latestAnswer || "AI answer appears here after mic question."}</p>
              {latestFollowup ? (
                <p className="mt-2 rounded-lg bg-slate-50 px-2 py-1 text-slate-600">
                  Next hint: {latestFollowup}
                </p>
              ) : null}
            </div>
          </aside>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
            <p className="text-slate-500">Detected regions</p>
            <p className="text-lg font-bold text-slate-900">{annotations.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
            <p className="text-slate-500">Frame insights</p>
            <p className="text-lg font-bold text-slate-900">{mission.frame_insights.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
            <p className="text-slate-500">Q&A turns</p>
            <p className="text-lg font-bold text-slate-900">{mission.qa_history.length}</p>
          </div>
        </div>

        {finalSummary ? (
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
            <p className="font-semibold text-emerald-900">Final Summary</p>
            <p className="mt-1 text-emerald-800">{finalSummary}</p>
          </section>
        ) : null}

        {cameraHint ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {cameraHint}
          </p>
        ) : null}

        <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
          Status: {status}
        </p>
      </section>
    </main>
  );
}
