import { LABEL_AR, LABEL_EN } from "@/lib/constants";
import { Language } from "@/lib/types";

const strings: Record<string, { ar: string; en: string }> = {
  app_title: {
    ar: "وكيل التوجيه الميداني",
    en: "Field Guidance Agent",
  },
  app_subtitle: {
    ar: "MVP للعمليات الميدانية الحكومية",
    en: "MVP for UAE government field operations",
  },
  start_session: { ar: "بدء جلسة", en: "Start Session" },
  language: { ar: "اللغة", en: "Language" },
  demo_mode: { ar: "وضع العرض", en: "Task Demo Mode" },
  open_worker: { ar: "فتح واجهة العامل", en: "Open Worker Flow" },
  open_supervisor: { ar: "واجهة المشرف", en: "Supervisor View" },
  open_demo: { ar: "مساعد العرض", en: "Demo Helper" },
  capture_frame: { ar: "التقاط صورة", en: "Capture Frame" },
  analyze: { ar: "تحليل", en: "Analyze" },
  next: { ar: "التالي", en: "Next" },
  repeat: { ar: "أعد", en: "Repeat" },
  done: { ar: "تم", en: "Done" },
  retake: { ar: "أعد التصوير", en: "Retake" },
  blocked: { ar: "متوقف", en: "Blocked" },
  confidence_low: {
    ar: "الثقة منخفضة، يرجى إعادة التصوير بزاوية مختلفة",
    en: "Low confidence, retake from a different angle",
  },
  escalate: {
    ar: "يرجى التصعيد للمشرف",
    en: "Escalate to supervisor",
  },
  risk_notice: {
    ar: "تعليمات سلامة: لا تلمس المكونات الحية أو تفتح أي لوحة.",
    en: "Safety notice: do not touch live components or open any panel.",
  },
  evidence: { ar: "أدلة", en: "Evidence" },
  generate_report: { ar: "توليد تقرير", en: "Generate Report" },
  load_session: { ar: "تحميل الجلسة", en: "Load Session" },
  supervisor_report: { ar: "تقرير المشرف", en: "Supervisor Report" },
  logs_timeline: { ar: "سجل الأحداث", en: "Logs Timeline" },
  missing_ppe: {
    ar: "معدات الحماية الشخصية ناقصة",
    en: "Required PPE missing",
  },
  no_video_storage: {
    ar: "الخصوصية: لا يتم حفظ فيديو خام",
    en: "Privacy: no raw video is stored",
  },
  scenario: { ar: "السيناريو", en: "Scenario" },
  session_created: { ar: "تم إنشاء الجلسة", en: "Session created" },
  worker_flow: { ar: "تدفق العامل", en: "Worker Flow" },
  guardrails: { ar: "ضوابط السلامة", en: "Guardrails" },
};

export function t(key: string, lang: Language): string {
  const entry = strings[key];
  if (entry) return entry[lang] ?? entry.en;
  const label = lang === "ar" ? LABEL_AR[key] : LABEL_EN[key];
  return label ?? key;
}

export function isRtl(lang: Language): boolean {
  return lang === "ar";
}
