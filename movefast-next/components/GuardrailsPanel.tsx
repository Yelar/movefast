import { Language } from "@/lib/types";

const text = {
  en: {
    title: "Guardrails",
    items: [
      "No raw video storage. Only still frames are kept locally.",
      "If confidence < 0.65, flow is blocked and retake is required.",
      "Unknown equipment or electrical hazard triggers supervisor escalation.",
      "No risky actions: no panel opening, no touching live components.",
    ],
  },
  ar: {
    title: "ضوابط السلامة",
    items: [
      "لا يتم تخزين فيديو خام. يتم حفظ صور ثابتة محلياً فقط.",
      "إذا كانت الثقة أقل من 0.65 يتم إيقاف التقدم ويطلب إعادة التصوير.",
      "عند معدات غير معروفة أو خطر كهربائي يجب التصعيد للمشرف.",
      "لا توجد إجراءات خطرة: ممنوع فتح اللوحات أو لمس مكونات حية.",
    ],
  },
};

export default function GuardrailsPanel({ lang }: { lang: Language }) {
  return (
    <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
      <h3 className="text-sm font-semibold text-amber-900">{text[lang].title}</h3>
      <ul className="mt-2 space-y-1 text-xs text-amber-900">
        {text[lang].items.map((item) => (
          <li key={item}>- {item}</li>
        ))}
      </ul>
    </section>
  );
}
