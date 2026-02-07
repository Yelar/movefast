import { DemoScenario } from "@/lib/constants";
import { VisionAnalysis } from "@/lib/types";

const scenarioMap: Record<DemoScenario, VisionAnalysis> = {
  water_meter_good: {
    asset_type: "water_meter",
    asset_confidence: 0.92,
    components: [
      { label: "meter_digits", present: true, confidence: 0.94, bbox: [0.2, 0.2, 0.4, 0.2] },
      { label: "seal_tag", present: true, confidence: 0.89, bbox: [0.58, 0.3, 0.2, 0.2] },
      { label: "serial_label", present: true, confidence: 0.9, bbox: [0.15, 0.7, 0.3, 0.12] },
    ],
    kit_items: [
      { label: "gloves", present: true, confidence: 0.87 },
      { label: "safety_glasses", present: true, confidence: 0.82 },
      { label: "helmet", present: true, confidence: 0.76 },
      { label: "flashlight", present: true, confidence: 0.74 },
      { label: "screwdriver", present: false, confidence: 0.44 },
      { label: "wrench", present: false, confidence: 0.42 },
    ],
    risk_flags: [],
    notes: "Clear reading and seal visible.",
  },
  water_meter_missing_seal: {
    asset_type: "water_meter",
    asset_confidence: 0.88,
    components: [
      { label: "meter_digits", present: true, confidence: 0.93 },
      { label: "seal_tag", present: false, confidence: 0.8 },
      { label: "serial_label", present: true, confidence: 0.87 },
    ],
    kit_items: [
      { label: "gloves", present: true, confidence: 0.9 },
      { label: "safety_glasses", present: true, confidence: 0.78 },
      { label: "helmet", present: true, confidence: 0.62 },
      { label: "flashlight", present: true, confidence: 0.69 },
      { label: "screwdriver", present: false, confidence: 0.4 },
      { label: "wrench", present: false, confidence: 0.3 },
    ],
    risk_flags: [],
    notes: "Seal tag not detected.",
  },
  extinguisher_low_confidence: {
    asset_type: "fire_extinguisher",
    asset_confidence: 0.51,
    components: [
      { label: "pressure_gauge", present: false, confidence: 0.4 },
      { label: "pin_seal", present: false, confidence: 0.47 },
      { label: "inspection_tag", present: true, confidence: 0.58 },
    ],
    kit_items: [
      { label: "gloves", present: true, confidence: 0.82 },
      { label: "safety_glasses", present: false, confidence: 0.72 },
      { label: "helmet", present: true, confidence: 0.63 },
      { label: "flashlight", present: false, confidence: 0.59 },
      { label: "screwdriver", present: false, confidence: 0.31 },
      { label: "wrench", present: false, confidence: 0.28 },
    ],
    risk_flags: [],
    notes: "Blurry photo and partial occlusion.",
  },
  fire_extinguisher_good: {
    asset_type: "fire_extinguisher",
    asset_confidence: 0.9,
    components: [
      { label: "pressure_gauge", present: true, confidence: 0.86 },
      { label: "pin_seal", present: true, confidence: 0.88 },
      { label: "inspection_tag", present: true, confidence: 0.91 },
    ],
    kit_items: [
      { label: "gloves", present: true, confidence: 0.84 },
      { label: "safety_glasses", present: true, confidence: 0.82 },
      { label: "helmet", present: true, confidence: 0.74 },
      { label: "flashlight", present: true, confidence: 0.65 },
      { label: "screwdriver", present: false, confidence: 0.32 },
      { label: "wrench", present: false, confidence: 0.25 },
    ],
    risk_flags: [],
    notes: "Extinguisher appears compliant.",
  },
  electrical_panel_hazard: {
    asset_type: "electrical_panel",
    asset_confidence: 0.86,
    components: [
      { label: "panel_label", present: true, confidence: 0.87 },
      { label: "breaker_row", present: true, confidence: 0.83 },
      { label: "warning_sticker", present: true, confidence: 0.81 },
    ],
    kit_items: [
      { label: "gloves", present: true, confidence: 0.76 },
      { label: "safety_glasses", present: true, confidence: 0.71 },
      { label: "helmet", present: true, confidence: 0.79 },
      { label: "flashlight", present: true, confidence: 0.73 },
      { label: "screwdriver", present: true, confidence: 0.67 },
      { label: "wrench", present: false, confidence: 0.33 },
    ],
    risk_flags: ["electrical_hazard"],
    notes: "Sparking/heat marks suspected.",
  },
  electrical_panel_good: {
    asset_type: "electrical_panel",
    asset_confidence: 0.89,
    components: [
      { label: "panel_label", present: true, confidence: 0.88 },
      { label: "breaker_row", present: true, confidence: 0.84 },
      { label: "warning_sticker", present: true, confidence: 0.87 },
    ],
    kit_items: [
      { label: "gloves", present: true, confidence: 0.8 },
      { label: "safety_glasses", present: true, confidence: 0.77 },
      { label: "helmet", present: true, confidence: 0.82 },
      { label: "flashlight", present: true, confidence: 0.74 },
      { label: "screwdriver", present: false, confidence: 0.38 },
      { label: "wrench", present: false, confidence: 0.21 },
    ],
    risk_flags: [],
    notes: "Visual inspection conditions acceptable.",
  },
};

export function getMockVisionAnalysis(scenario: DemoScenario): VisionAnalysis {
  return scenarioMap[scenario] ?? scenarioMap.water_meter_good;
}

export function listMockScenarios() {
  return Object.keys(scenarioMap);
}
