import { LABEL_AR, LABEL_EN, PPE_ITEMS } from "@/lib/constants";
import { findStep, selectSopByAssetType } from "@/lib/sop-templates";
import {
  GuidanceResponse,
  GuidanceUserAction,
  LogEvent,
  Session,
  SopStep,
  VisionAnalysis,
} from "@/lib/types";
import { makeId, nowIso } from "@/lib/utils";

function labelText(label: string, lang: Session["language"]) {
  return lang === "ar" ? (LABEL_AR[label] ?? label) : (LABEL_EN[label] ?? label);
}

function makeLog(
  type: string,
  message: { ar: string; en: string },
  payload?: unknown,
): LogEvent {
  return {
    event_id: makeId("log"),
    type,
    ts: nowIso(),
    message,
    payload,
  };
}

function findCurrentStep(session: Session): SopStep | null {
  const sop = session.sop_id ? selectSopByAssetType(session.asset_type) : null;
  if (!sop) return null;

  if (session.current_step_id) {
    return findStep(sop, session.current_step_id);
  }

  return sop.steps[0] ?? null;
}

function nextStep(session: Session, currentStepId: string | null): string | null {
  const sop = session.sop_id ? selectSopByAssetType(session.asset_type) : null;
  if (!sop) return null;

  if (!currentStepId) return sop.steps[0]?.step_id ?? null;
  const currentIndex = sop.steps.findIndex((step) => step.step_id === currentStepId);
  if (currentIndex < 0) return sop.steps[0]?.step_id ?? null;
  if (currentIndex >= sop.steps.length - 1) return currentStepId;
  return sop.steps[currentIndex + 1]?.step_id ?? currentStepId;
}

export function applyGuidance({
  session,
  analysis,
  userAction,
  stepOverride,
}: {
  session: Session;
  analysis: VisionAnalysis;
  userAction: GuidanceUserAction;
  stepOverride?: string;
}): { updatedSession: Session; response: GuidanceResponse; newLogs: LogEvent[] } {
  const lang = session.language;
  const sop = session.sop_id ? selectSopByAssetType(session.asset_type) : null;
  const newLogs: LogEvent[] = [];

  if (analysis.asset_confidence < 0.65) {
    newLogs.push(
      makeLog(
        "LOW_CONFIDENCE",
        {
          ar: "الثقة منخفضة. يرجى إعادة التصوير بزاوية أخرى.",
          en: "Low confidence. Retake image from a different angle.",
        },
        { asset_confidence: analysis.asset_confidence },
      ),
    );
  }

  if (
    analysis.risk_flags.includes("unknown_equipment") ||
    analysis.risk_flags.includes("electrical_hazard")
  ) {
    newLogs.push(
      makeLog(
        "ESCALATE_SUPERVISOR",
        {
          ar: "تم اكتشاف خطر محتمل. يجب التصعيد للمشرف.",
          en: "Potential hazard detected. Escalate to supervisor.",
        },
        { risk_flags: analysis.risk_flags },
      ),
    );
  }

  const resolvedStepId = stepOverride ?? session.current_step_id;
  const currentStep =
    (resolvedStepId ? findStep(sop, resolvedStepId) : null) ??
    findCurrentStep({ ...session, current_step_id: resolvedStepId ?? session.current_step_id });

  const requiredKit = currentStep?.required_kit_items ?? [];
  const kitChecklist = analysis.kit_items.map((item) => ({
    label: labelText(item.label, lang),
    present: item.present,
    confidence: item.confidence,
    required: requiredKit.includes(item.label),
  }));

  const ppeMissing = analysis.kit_items.find(
    (item) =>
      PPE_ITEMS.includes(item.label as (typeof PPE_ITEMS)[number]) &&
      requiredKit.includes(item.label) &&
      !item.present &&
      item.confidence >= 0.6,
  );

  if (ppeMissing) {
    newLogs.push(
      makeLog(
        "PPE_MISSING",
        {
          ar: "معدات الحماية الشخصية المطلوبة غير موجودة.",
          en: "Required PPE item appears missing.",
        },
        { label: ppeMissing.label, confidence: ppeMissing.confidence },
      ),
    );
  }

  const blockedByConfidence = analysis.asset_confidence < 0.65;
  const blockedByRisk =
    analysis.risk_flags.includes("unknown_equipment") ||
    analysis.risk_flags.includes("electrical_hazard");
  const blockedByPpe = Boolean(ppeMissing);
  const blocked = blockedByConfidence || blockedByRisk || blockedByPpe;

  let blockReason: string | undefined;
  if (blockedByConfidence) {
    blockReason =
      lang === "ar"
        ? "ثقة النموذج منخفضة. أعد التصوير من زاوية مختلفة."
        : "Model confidence is low. Retake from a different angle.";
  } else if (blockedByRisk) {
    blockReason =
      lang === "ar"
        ? "تم اكتشاف خطر. أوقف المهمة وصعّد للمشرف."
        : "Hazard detected. Stop task and escalate to supervisor.";
  } else if (blockedByPpe) {
    blockReason =
      lang === "ar"
        ? "معدات السلامة المطلوبة غير مكتملة."
        : "Required safety equipment is incomplete.";
  }

  const now = nowIso();
  let currentStepId = currentStep?.step_id ?? session.current_step_id;
  const nextAction = userAction;

  const steps = [...session.steps];
  const activeStepId = currentStepId;

  const addOrUpdateStepEvent = (result: "DONE" | "SKIPPED" | "BLOCKED", notes?: string) => {
    if (!activeStepId) return;
    const existing = steps.find((step) => step.step_id === activeStepId);
    if (!existing) {
      steps.push({
        step_id: activeStepId,
        suggested_at: now,
        confirmed_at: result === "DONE" ? now : undefined,
        result,
        notes,
      });
      return;
    }
    existing.result = result;
    existing.notes = notes;
    if (result === "DONE") existing.confirmed_at = now;
  };

  if (blocked) {
    addOrUpdateStepEvent("BLOCKED", blockReason);
  } else if (nextAction === "confirm") {
    addOrUpdateStepEvent("DONE");
    currentStepId = nextStep(session, activeStepId);
  } else if (nextAction === "retake") {
    addOrUpdateStepEvent("BLOCKED", lang === "ar" ? "إعادة تصوير مطلوبة" : "Retake requested");
  } else if (nextAction === "repeat") {
    addOrUpdateStepEvent("SKIPPED", lang === "ar" ? "إعادة شرح الخطوة" : "Step repeated");
  } else if (nextAction === "next" && !activeStepId && sop?.steps[0]) {
    currentStepId = sop.steps[0].step_id;
  }

  const stepAfter =
    findStep(sop, currentStepId ?? null) ??
    (currentStepId ? null : sop?.steps[0] ?? null);

  const response: GuidanceResponse = {
    blocked,
    block_reason: blockReason,
    step: {
      step_id: stepAfter?.step_id ?? null,
      title: stepAfter ? stepAfter.title[lang] : lang === "ar" ? "لا توجد خطوة" : "No step",
      instructions: stepAfter
        ? stepAfter.instructions[lang]
        : lang === "ar"
          ? "لم يتم العثور على SOP مناسب."
          : "No SOP matched.",
      look_for: stepAfter
        ? stepAfter.look_for[lang]
        : lang === "ar"
          ? ""
          : "",
      safety_notes: stepAfter
        ? stepAfter.safety_notes[lang]
        : lang === "ar"
          ? "فحص بصري فقط."
          : "Visual inspection only.",
    },
    kit_checklist: kitChecklist,
    next_actions: blocked
      ? [
          lang === "ar" ? "أعد التصوير" : "Retake image",
          lang === "ar" ? "أرسل للمشرف" : "Escalate to supervisor",
        ]
      : [
          lang === "ar" ? "التقط دليلًا إذا لزم" : "Capture evidence if required",
          lang === "ar" ? "أكد الخطوة" : "Confirm step",
        ],
    evidence_prompt: stepAfter?.evidence_required
      ? lang === "ar"
        ? "التقط صورة واضحة لهذه الخطوة"
        : "Capture a clear evidence photo for this step"
      : null,
    escalate: blockedByRisk,
  };

  const updatedSession: Session = {
    ...session,
    asset_type: (analysis.asset_type as Session["asset_type"]) ?? session.asset_type,
    asset_confidence: analysis.asset_confidence,
    current_step_id: response.step.step_id,
    steps,
    logs: [...session.logs, ...newLogs],
  };

  return { updatedSession, response, newLogs };
}
