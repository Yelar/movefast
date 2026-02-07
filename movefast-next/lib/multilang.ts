import { WorkerLanguage } from "@/lib/mission-types";

export const LANG_OPTIONS: { code: WorkerLanguage; label: string }[] = [
  { code: "en", label: "English" },
  { code: "ar", label: "العربية" },
  { code: "hi", label: "हिन्दी" },
  { code: "ur", label: "اردو" },
  { code: "tl", label: "Tagalog" },
];

export function isRtlLanguage(lang: WorkerLanguage): boolean {
  return lang === "ar" || lang === "ur";
}

const dict: Record<string, Record<WorkerLanguage, string>> = {
  app_name: {
    en: "Realtime Field Walkthrough",
    ar: "الإرشاد الميداني الفوري",
    hi: "रीयलटाइम फील्ड वॉकथ्रू",
    ur: "ریئل ٹائم فیلڈ واک تھرو",
    tl: "Realtime na Field Walkthrough",
  },
  supervisor_prompt: {
    en: "Supervisor Prompt",
    ar: "تعليمات المشرف",
    hi: "सुपरवाइज़र निर्देश",
    ur: "سپروائزر ہدایت",
    tl: "Prompt ng Supervisor",
  },
  create_mission: {
    en: "Create Mission",
    ar: "إنشاء مهمة",
    hi: "मिशन बनाएं",
    ur: "مشن بنائیں",
    tl: "Gumawa ng Mission",
  },
  start_camera: {
    en: "Start Camera",
    ar: "تشغيل الكاميرا",
    hi: "कैमरा शुरू करें",
    ur: "کیمرہ شروع کریں",
    tl: "I-start ang Camera",
  },
  start_walkthrough: {
    en: "Start Walkthrough",
    ar: "بدء الإرشاد",
    hi: "वॉकथ्रू शुरू करें",
    ur: "واک تھرو شروع کریں",
    tl: "Simulan ang Walkthrough",
  },
  stop_walkthrough: {
    en: "Stop Walkthrough",
    ar: "إيقاف الإرشاد",
    hi: "वॉकथ्रू रोकें",
    ur: "واک تھرو روکیں",
    tl: "Itigil ang Walkthrough",
  },
  transcribe: {
    en: "Record Voice (Uplift STT)",
    ar: "تسجيل صوت (Uplift STT)",
    hi: "आवाज़ रिकॉर्ड करें (Uplift STT)",
    ur: "آواز ریکارڈ کریں (Uplift STT)",
    tl: "I-record ang Boses (Uplift STT)",
  },
  finalize: {
    en: "Finalize Mission",
    ar: "إنهاء المهمة",
    hi: "मिशन समाप्त करें",
    ur: "مشن مکمل کریں",
    tl: "Tapusin ang Mission",
  },
};

export function tr(key: keyof typeof dict, lang: WorkerLanguage): string {
  return dict[key]?.[lang] ?? dict[key]?.en ?? key;
}

export function localeFromWorkerLanguage(lang: WorkerLanguage): string {
  if (lang === "ar") return "ar";
  if (lang === "hi") return "hi";
  if (lang === "ur") return "ur";
  if (lang === "tl") return "tl";
  return "en";
}
