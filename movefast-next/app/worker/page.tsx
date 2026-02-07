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
  MissionSession,
  WalkthroughStepResponse,
} from "@/lib/mission-types";
import { isRtlLanguage, tr } from "@/lib/multilang";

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

export default function WorkerPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const analysisRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const loopRef = useRef<number | null>(null);
  const frameCounterRef = useRef(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const [isHydrated, setIsHydrated] = useState(false);
  const [missionId, setMissionId] = useState<string | null>(null);
  const [mission, setMission] = useState<MissionSession | null>(null);
  const [manualMissionId, setManualMissionId] = useState("");

  const [annotations, setAnnotations] = useState<AnnotationBox[]>([]);
  const [step, setStep] = useState<WalkthroughStepResponse | null>(null);
  const [latestTranscript, setLatestTranscript] = useState("");
  const [transcripts, setTranscripts] = useState<string[]>([]);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [busyStep, setBusyStep] = useState(false);
  const [status, setStatus] = useState("");
  const [cameraHint, setCameraHint] = useState("");
  const [latestKeyframe, setLatestKeyframe] = useState<string>("");
  const [finalSummary, setFinalSummary] = useState("");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const audioOutputRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioUrlRef = useRef<string | null>(null);
  const lastSpokenTextRef = useRef("");

  const lang = mission?.language ?? "en";
  const dir = useMemo(() => (isRtlLanguage(lang) ? "rtl" : "ltr"), [lang]);

  useEffect(() => {
    setIsHydrated(true);
    const fromUrl = new URLSearchParams(window.location.search).get("mission_id");
    const resolvedMissionId = fromUrl || getActiveMissionId();
    setMissionId(resolvedMissionId);
    if (resolvedMissionId) {
      const localMission = getMissionLocal(resolvedMissionId);
      if (localMission) setMission(localMission);
    }
  }, []);

  useEffect(() => {
    if (!missionId) return;

    fetch(`/api/mission/${missionId}`)
      .then((res) => res.json())
      .then((payload: { mission?: MissionSession }) => {
        if (!payload.mission) return;
        setMission(payload.mission);
        saveMissionLocal(payload.mission);
      })
      .catch(() => undefined);
  }, [missionId]);

  useEffect(() => {
    return () => {
      stopWalkthrough();
      stopCameraStream();
      stopRecorderStream();
      if (audioOutputRef.current) {
        audioOutputRef.current.pause();
        audioOutputRef.current = null;
      }
      if (activeAudioUrlRef.current) {
        URL.revokeObjectURL(activeAudioUrlRef.current);
        activeAudioUrlRef.current = null;
      }
    };
  }, []);

  function stopCameraStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setIsCameraReady(false);
  }

  function stopRecorderStream() {
    audioStreamRef.current?.getTracks().forEach((track) => track.stop());
    audioStreamRef.current = null;
  }

  async function startCamera() {
    if (
      typeof window !== "undefined" &&
      !window.isSecureContext &&
      window.location.hostname !== "localhost"
    ) {
      setStatus("Camera blocked on insecure origin.");
      setCameraHint(
        "Use HTTPS when opening this app from your phone. Camera APIs are blocked on plain HTTP.",
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("Camera API unavailable on this browser.");
      setCameraHint("Update to a modern mobile browser (Safari/Chrome latest).");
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
          continue;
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
      setStatus("Camera started.");
    } catch (error) {
      setStatus(cameraFailureMessage(error));
      if (!cameraHint) {
        setCameraHint(
          "If this is your phone: grant camera permission and make sure the app URL is HTTPS.",
        );
      }
    }
  }

  function runCvTick() {
    const video = videoRef.current;
    const analysisCanvas = analysisRef.current;
    const overlayCanvas = overlayRef.current;
    if (!video || !analysisCanvas || !overlayCanvas) return;
    if (!video.videoWidth || !video.videoHeight) return;

    const ow = video.videoWidth;
    const oh = video.videoHeight;

    overlayCanvas.width = ow;
    overlayCanvas.height = oh;

    const aw = 320;
    const ah = Math.round((oh / ow) * aw);
    analysisCanvas.width = aw;
    analysisCanvas.height = ah;

    const analysisCtx = analysisCanvas.getContext("2d");
    const overlayCtx = overlayCanvas.getContext("2d");
    if (!analysisCtx || !overlayCtx) return;

    analysisCtx.drawImage(video, 0, 0, aw, ah);
    const boxes = detectSalientRegions(analysisCtx, aw, ah);

    setAnnotations(boxes);
    drawAnnotations(overlayCtx, ow, oh, boxes, step?.focus_targets);

    frameCounterRef.current += 1;
    if (frameCounterRef.current % 8 === 0) {
      const frame = analysisCanvas.toDataURL("image/jpeg", 0.6);
      setLatestKeyframe(frame);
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
    };
  }

  async function playTts(text: string, force = false) {
    if (!force && text === lastSpokenTextRef.current) return;
    lastSpokenTextRef.current = text;

    const res = await fetch("/api/uplift/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language: lang }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setStatus(err.error ?? "TTS failed");
      return;
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);

    if (audioOutputRef.current) {
      audioOutputRef.current.pause();
      audioOutputRef.current = null;
    }
    if (activeAudioUrlRef.current) {
      URL.revokeObjectURL(activeAudioUrlRef.current);
      activeAudioUrlRef.current = null;
    }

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

  async function requestStep(transcriptOverride?: string) {
    if (!mission || busyStep) return;
    setBusyStep(true);

    try {
      const effectiveTranscript = transcriptOverride ?? latestTranscript;
      const res = await fetch("/api/walkthrough/step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mission_id: mission.mission_id,
          transcript: effectiveTranscript,
          annotations,
          keyframe: latestKeyframe,
          mission_seed: missionSeedPayload(),
        }),
      });

      const payload = (await res.json()) as {
        step?: WalkthroughStepResponse;
        error?: string;
      };

      if (!payload.step) {
        setStatus(payload.error ?? "Step generation failed");
        return;
      }

      setStep(payload.step);
      setStatus(`AI step generated (${payload.step.model}).`);

      if (autoSpeak) {
        const speech = `${payload.step.instruction}. ${payload.step.safety_note}`;
        await playTts(speech);
      }
    } finally {
      setBusyStep(false);
    }
  }

  function startWalkthrough() {
    if (!isCameraReady || !mission) return;
    if (loopRef.current) window.clearInterval(loopRef.current);

    runCvTick();
    requestStep();

    loopRef.current = window.setInterval(runCvTick, 350);

    setIsRunning(true);
    setStatus("Walkthrough started.");
  }

  function stopWalkthrough() {
    if (loopRef.current) {
      window.clearInterval(loopRef.current);
      loopRef.current = null;
    }
    setIsRunning(false);
  }

  async function toggleMic() {
    if (!isRecording) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        audioStreamRef.current = stream;

        if (typeof MediaRecorder === "undefined") {
          setStatus("Voice recording is not supported on this mobile browser.");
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
          if (event.data.size > 0) audioChunksRef.current.push(event.data);
        };

        recorder.onstop = async () => {
          const blobType = supportedMime ?? "audio/webm";
          const blob = new Blob(audioChunksRef.current, { type: blobType });
          const form = new FormData();
          const ext = blobType.includes("mp4")
            ? "mp4"
            : blobType.includes("mpeg")
              ? "mp3"
              : "webm";
          form.append("audio", blob, `worker_audio.${ext}`);
          form.append("language", lang);

          const res = await fetch("/api/uplift/stt", {
            method: "POST",
            body: form,
          });

          const payload = (await res.json()) as { transcript?: string; error?: string };
          if (payload.transcript) {
            setLatestTranscript(payload.transcript);
            setTranscripts((prev) => [payload.transcript as string, ...prev].slice(0, 6));
            setStatus("Voice transcribed with Uplift.");
            await requestStep(payload.transcript);
          } else {
            setStatus(payload.error ?? "STT failed");
          }

          stopRecorderStream();
        };

        recorder.start();
        setIsRecording(true);
        setMicEnabled(true);
        setStatus("Microphone ON. Ask your question, then tap Mic OFF.");
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Unable to start recording");
      }
      return;
    }

    mediaRecorderRef.current?.stop();
    setIsRecording(false);
    setMicEnabled(false);
    setStatus("Microphone OFF. Processing question...");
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

    if (!payload.summary || !payload.mission) {
      setStatus(payload.error ?? "Finalize failed");
      return;
    }

    setMission(payload.mission);
    setFinalSummary(payload.summary);
    saveMissionLocal(payload.mission);
    await playTts(payload.summary, true);
  }

  async function playVoiceCheck() {
    await playTts("Uplift voice is connected and ready.", true);
  }

  async function askNow() {
    await requestStep(latestTranscript);
  }

  function loadMissionFromManualId() {
    const normalized = manualMissionId.trim();
    if (!normalized) return;
    setMissionId(normalized);
    const localMission = getMissionLocal(normalized);
    if (localMission) {
      setMission(localMission);
    } else {
      setMission(null);
      setStatus("Mission ID set. Fetching from server...");
    }
  }

  if (!isHydrated) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-8 sm:px-6">
        <section className="card space-y-4 p-6 text-sm">
          <p>Loading worker page...</p>
        </section>
      </main>
    );
  }

  if (!mission) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-8 sm:px-6">
        <section className="card space-y-4 p-6 text-sm">
          <p>No mission loaded. Create one in Supervisor first.</p>
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-600">
              If you opened this from your phone, paste mission id manually:
            </p>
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
            <Link href="/" className="rounded-lg bg-slate-100 px-3 py-2 font-semibold text-slate-700">
              Home
            </Link>
            <Link href="/supervisor" className="rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white">
              Supervisor Setup
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main dir={dir} className={`mx-auto min-h-screen w-full max-w-5xl space-y-4 px-4 py-6 sm:px-6 ${isRtlLanguage(lang) ? "font-ar" : ""}`}>
      <section className="card space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{tr("app_name", lang)}</h1>
            <p className="text-xs text-slate-600">Mission: {mission.mission_id}</p>
          </div>
          <div className="flex gap-2 text-sm">
            <Link href="/" className="rounded-lg bg-slate-100 px-3 py-2 font-medium text-slate-700">
              Home
            </Link>
            <Link href="/supervisor" className="rounded-lg bg-emerald-600 px-3 py-2 font-medium text-white">
              Supervisor
            </Link>
          </div>
        </div>

        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
          <p className="font-semibold text-slate-800">Supervisor Objective</p>
          <p className="mt-1 text-slate-700">{mission.supervisor_prompt}</p>
        </section>

        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-slate-900">
            <video ref={videoRef} className="aspect-[4/3] w-full object-cover" playsInline muted />
            <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full" />
            <canvas ref={analysisRef} className="hidden" />
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <button
                type="button"
                onClick={startCamera}
                className="rounded-lg bg-slate-800 px-3 py-2 font-semibold text-white"
              >
                {tr("start_camera", lang)}
              </button>
              <button
                type="button"
                onClick={isRunning ? stopWalkthrough : startWalkthrough}
                disabled={!isCameraReady}
                className="rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white disabled:opacity-60"
              >
                {isRunning ? tr("stop_walkthrough", lang) : tr("start_walkthrough", lang)}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-sm">
              <button
                type="button"
                onClick={toggleMic}
                className={`rounded-lg px-3 py-2 font-semibold text-white ${
                  isRecording ? "bg-rose-600" : "bg-teal-600"
                }`}
              >
                {isRecording ? "Mic OFF" : "Mic ON"}
              </button>
              <button
                type="button"
                onClick={finalizeMission}
                className="rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white"
              >
                {tr("finalize", lang)}
              </button>
            </div>

            <button
              type="button"
              onClick={askNow}
              disabled={busyStep}
              className="w-full rounded-lg bg-slate-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              Ask AI Now
            </button>

            <button
              type="button"
              onClick={playVoiceCheck}
              className="w-full rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white"
            >
              Test Uplift Voice
            </button>

            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={autoSpeak} onChange={(e) => setAutoSpeak(e.target.checked)} />
              Auto-speak instructions (Uplift TTS)
            </label>

            <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
              <p className="font-semibold text-slate-800">Live AI Instruction</p>
              <p className="mt-1 text-slate-700">{step?.instruction ?? "Waiting for first step..."}</p>
              <p className="mt-2 text-xs text-amber-700">Safety: {step?.safety_note ?? "-"}</p>
              <p className="mt-1 text-xs text-slate-500">Model: {step?.model ?? "-"}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
              <p className="font-semibold text-slate-800">Focus Targets</p>
              <ul className="mt-1 space-y-1 text-slate-700">
                {(step?.focus_targets ?? []).map((target) => (
                  <li key={target}>- {target}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
            <p className="font-semibold text-slate-800">Latest Transcript (Uplift STT)</p>
            <p className="mt-1 text-slate-700">{latestTranscript || "No transcript yet."}</p>
            <div className="mt-2 space-y-1">
              {transcripts.map((item, idx) => (
                <p key={`${idx}-${item.slice(0, 24)}`} className="rounded bg-slate-50 px-2 py-1 text-slate-600">
                  {item}
                </p>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
            <p className="font-semibold text-slate-800">Realtime CV Stats</p>
            <p className="mt-1 text-slate-700">Detected regions: {annotations.length}</p>
            <p className="text-slate-700">Camera ready: {isCameraReady ? "yes" : "no"}</p>
            <p className="text-slate-700">Walkthrough active: {isRunning ? "yes" : "no"}</p>
            <p className="text-slate-700">Mic mode: {micEnabled ? "on" : "off"}</p>
          </section>
        </div>

        {finalSummary ? (
          <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
            <p className="font-semibold text-emerald-900">Final Mission Summary</p>
            <p className="mt-1 text-emerald-800">{finalSummary}</p>
          </section>
        ) : null}

        {cameraHint ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {cameraHint}
          </p>
        ) : null}

        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">Status: {status || "idle"}</p>
      </section>
    </main>
  );
}
