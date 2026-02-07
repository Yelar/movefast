import { SOP } from "@/lib/types";

export const SOP_TEMPLATES: SOP[] = [
  {
    sop_id: "sop_water_meter_v1",
    asset_type: "water_meter",
    steps: [
      {
        step_id: "wm_1",
        title: {
          ar: "تحديد العداد",
          en: "Identify Meter",
        },
        instructions: {
          ar: "وجه الكاميرا للعداد وتأكد من ظهور أرقام العداد وملصق الرقم التسلسلي.",
          en: "Aim the camera at the meter and ensure meter digits and serial label are visible.",
        },
        look_for: {
          ar: "أرقام العداد + الملصق التسلسلي",
          en: "Meter digits + serial label",
        },
        required_components: ["meter_digits", "serial_label"],
        required_kit_items: ["gloves", "safety_glasses", "flashlight"],
        evidence_required: true,
        safety_notes: {
          ar: "فحص بصري فقط. لا تفك أي أجزاء.",
          en: "Visual check only. Do not dismantle any part.",
        },
      },
      {
        step_id: "wm_2",
        title: {
          ar: "فحص ختم الأمان",
          en: "Check Seal Tag",
        },
        instructions: {
          ar: "التقط صورة واضحة لختم الأمان للتحقق من وجوده وسلامته.",
          en: "Capture a clear image of the seal tag to confirm presence and integrity.",
        },
        look_for: {
          ar: "ختم أمان ظاهر وغير متضرر",
          en: "Seal tag visible and intact",
        },
        required_components: ["seal_tag"],
        required_kit_items: ["gloves", "safety_glasses"],
        evidence_required: true,
        safety_notes: {
          ar: "لا تلمس الأجزاء الداخلية أو الوصلات.",
          en: "Do not touch internal parts or fittings.",
        },
      },
      {
        step_id: "wm_3",
        title: {
          ar: "تأكيد القراءة",
          en: "Confirm Reading",
        },
        instructions: {
          ar: "راجع الصورة النهائية وتأكد أن الأرقام واضحة قبل الإرسال.",
          en: "Review the final image and confirm digits are readable before submitting.",
        },
        look_for: {
          ar: "وضوح كامل للأرقام",
          en: "Full readability of digits",
        },
        required_components: ["meter_digits"],
        required_kit_items: ["gloves"],
        evidence_required: false,
        safety_notes: {
          ar: "لا توجد إجراءات ميكانيكية مطلوبة.",
          en: "No mechanical action is required.",
        },
      },
    ],
  },
  {
    sop_id: "sop_fire_extinguisher_v1",
    asset_type: "fire_extinguisher",
    steps: [
      {
        step_id: "fe_1",
        title: {
          ar: "التحقق من الملصق",
          en: "Check Identification Tag",
        },
        instructions: {
          ar: "صوّر الملصق وبطاقة الفحص بوضوح.",
          en: "Capture the serial/inspection tag clearly.",
        },
        look_for: {
          ar: "بطاقة الفحص + بيانات التعريف",
          en: "Inspection tag + identification details",
        },
        required_components: ["inspection_tag"],
        required_kit_items: ["gloves", "safety_glasses"],
        evidence_required: true,
        safety_notes: {
          ar: "لا تنزع الطفاية من مكانها.",
          en: "Do not remove extinguisher from mount.",
        },
      },
      {
        step_id: "fe_2",
        title: {
          ar: "فحص مقياس الضغط",
          en: "Inspect Pressure Gauge",
        },
        instructions: {
          ar: "تأكد بصرياً من أن مؤشر الضغط ضمن النطاق المسموح.",
          en: "Visually verify the gauge pointer is in the acceptable zone.",
        },
        look_for: {
          ar: "مؤشر الضغط في النطاق",
          en: "Gauge pointer in normal range",
        },
        required_components: ["pressure_gauge"],
        required_kit_items: ["gloves", "safety_glasses", "flashlight"],
        evidence_required: true,
        safety_notes: {
          ar: "فحص بصري فقط. لا تضغط المقبض.",
          en: "Visual inspection only. Do not squeeze the handle.",
        },
      },
      {
        step_id: "fe_3",
        title: {
          ar: "فحص ختم الدبوس",
          en: "Inspect Pin Seal",
        },
        instructions: {
          ar: "أكد أن ختم الدبوس موجود وسليم من دون كسر.",
          en: "Confirm the pin seal is present and unbroken.",
        },
        look_for: {
          ar: "ختم دبوس سليم",
          en: "Intact pin seal",
        },
        required_components: ["pin_seal"],
        required_kit_items: ["gloves", "helmet"],
        evidence_required: false,
        safety_notes: {
          ar: "لا تفك أي جزء من الطفاية.",
          en: "Do not disassemble any extinguisher part.",
        },
      },
    ],
  },
  {
    sop_id: "sop_electrical_panel_visual_v1",
    asset_type: "electrical_panel",
    steps: [
      {
        step_id: "ep_1",
        title: {
          ar: "تحديد اللوحة والتحذيرات",
          en: "Identify Panel and Warnings",
        },
        instructions: {
          ar: "التقط صورة تُظهر ملصق اللوحة وملصق التحذير بوضوح.",
          en: "Capture a photo showing panel label and warning sticker clearly.",
        },
        look_for: {
          ar: "ملصق اللوحة + ملصق تحذير",
          en: "Panel label + warning sticker",
        },
        required_components: ["panel_label", "warning_sticker"],
        required_kit_items: ["helmet", "safety_glasses", "flashlight"],
        evidence_required: true,
        safety_notes: {
          ar: "ممنوع فتح اللوحة أو لمس أي مكونات.",
          en: "Do not open the panel or touch any component.",
        },
      },
      {
        step_id: "ep_2",
        title: {
          ar: "فحص صف القواطع بصرياً",
          en: "Visually Inspect Breaker Row",
        },
        instructions: {
          ar: "من مسافة آمنة، صوّر صف القواطع للتحقق من الترتيب والملصقات.",
          en: "From a safe distance, capture breaker row to verify order and labels.",
        },
        look_for: {
          ar: "صف القواطع واضح",
          en: "Breaker row visible",
        },
        required_components: ["breaker_row"],
        required_kit_items: ["helmet", "safety_glasses", "gloves"],
        evidence_required: true,
        safety_notes: {
          ar: "فحص بصري فقط. عند أي خطر كهربائي يجب التصعيد فوراً.",
          en: "Visual-only inspection. Escalate immediately if electrical hazard appears.",
        },
      },
      {
        step_id: "ep_3",
        title: {
          ar: "تأكيد الحالة ورفع التقرير",
          en: "Confirm Status and Submit",
        },
        instructions: {
          ar: "إذا كانت الإشارات غير واضحة أو ظهر خطر، أوقف المهمة وصعّد للمشرف.",
          en: "If markings are unclear or hazard is detected, stop and escalate to supervisor.",
        },
        look_for: {
          ar: "لا توجد أعطال بصرية ظاهرة",
          en: "No visible anomaly",
        },
        required_components: ["panel_label"],
        required_kit_items: ["helmet"],
        evidence_required: false,
        safety_notes: {
          ar: "لا يوجد أي توجيه للتعامل المباشر مع الكهرباء.",
          en: "No direct electrical handling is instructed.",
        },
      },
    ],
  },
];

export function selectSopByAssetType(assetType: string): SOP | null {
  return SOP_TEMPLATES.find((s) => s.asset_type === assetType) ?? null;
}

export function findStep(sop: SOP | null, stepId: string | null) {
  if (!sop || !stepId) return null;
  return sop.steps.find((step) => step.step_id === stepId) ?? null;
}
