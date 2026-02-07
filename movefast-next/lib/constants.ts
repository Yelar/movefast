import { AssetType } from "@/lib/types";

export const ASSET_TYPES: AssetType[] = [
  "water_meter",
  "fire_extinguisher",
  "electrical_panel",
  "unknown",
];

export const KIT_ITEMS = [
  "gloves",
  "safety_glasses",
  "helmet",
  "flashlight",
  "screwdriver",
  "wrench",
] as const;

export const PPE_ITEMS = ["gloves", "safety_glasses", "helmet"] as const;

export const COMPONENTS_BY_ASSET: Record<string, string[]> = {
  water_meter: ["meter_digits", "seal_tag", "serial_label"],
  fire_extinguisher: ["pressure_gauge", "pin_seal", "inspection_tag"],
  electrical_panel: ["panel_label", "breaker_row", "warning_sticker"],
};

export const LABEL_AR: Record<string, string> = {
  water_meter: "عداد مياه",
  fire_extinguisher: "طفاية حريق",
  electrical_panel: "لوحة كهربائية",
  unknown: "غير معروف",
  meter_digits: "أرقام العداد",
  seal_tag: "ختم الأمان",
  serial_label: "الملصق التسلسلي",
  pressure_gauge: "مقياس الضغط",
  pin_seal: "ختم الدبوس",
  inspection_tag: "بطاقة الفحص",
  panel_label: "ملصق اللوحة",
  breaker_row: "صف القواطع",
  warning_sticker: "ملصق التحذير",
  gloves: "قفازات",
  safety_glasses: "نظارات سلامة",
  helmet: "خوذة",
  flashlight: "مصباح يدوي",
  screwdriver: "مفك",
  wrench: "مفتاح ربط",
};

export const LABEL_EN: Record<string, string> = {
  water_meter: "Water meter",
  fire_extinguisher: "Fire extinguisher",
  electrical_panel: "Electrical panel",
  unknown: "Unknown",
  meter_digits: "Meter digits",
  seal_tag: "Seal tag",
  serial_label: "Serial label",
  pressure_gauge: "Pressure gauge",
  pin_seal: "Pin seal",
  inspection_tag: "Inspection tag",
  panel_label: "Panel label",
  breaker_row: "Breaker row",
  warning_sticker: "Warning sticker",
  gloves: "Gloves",
  safety_glasses: "Safety glasses",
  helmet: "Helmet",
  flashlight: "Flashlight",
  screwdriver: "Screwdriver",
  wrench: "Wrench",
};

export const DEMO_SCENARIOS = [
  "water_meter_good",
  "water_meter_missing_seal",
  "extinguisher_low_confidence",
  "fire_extinguisher_good",
  "electrical_panel_hazard",
  "electrical_panel_good",
] as const;

export type DemoScenario = (typeof DEMO_SCENARIOS)[number];
