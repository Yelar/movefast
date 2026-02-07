export type Language = "ar" | "en";

export type AssetType =
  | "water_meter"
  | "fire_extinguisher"
  | "electrical_panel"
  | "unknown";

export type StepResult = "DONE" | "SKIPPED" | "BLOCKED";

export type BBox = [number, number, number, number];

export type VisionItem = {
  label: string;
  present: boolean;
  confidence: number;
  bbox?: BBox;
};

export type VisionAnalysis = {
  asset_type: string;
  asset_confidence: number;
  components: VisionItem[];
  kit_items: VisionItem[];
  risk_flags: string[];
  notes: string;
};

export type SopStep = {
  step_id: string;
  title: { ar: string; en: string };
  instructions: { ar: string; en: string };
  look_for: { ar: string; en: string };
  required_components: string[];
  required_kit_items: string[];
  evidence_required: boolean;
  safety_notes: { ar: string; en: string };
};

export type SOP = {
  sop_id: string;
  asset_type: string;
  steps: SopStep[];
};

export type StepEvent = {
  step_id: string;
  suggested_at: string;
  confirmed_at?: string;
  result: StepResult;
  notes?: string;
};

export type EvidenceItem = {
  evidence_id: string;
  step_id: string;
  type: "photo";
  data_url: string;
  labels: string[];
  captured_at: string;
};

export type LogEvent = {
  event_id: string;
  type: string;
  ts: string;
  message: { ar: string; en: string };
  payload?: unknown;
};

export type Session = {
  session_id: string;
  site_id: string;
  worker_id: string;
  language: Language;
  asset_type: AssetType;
  asset_confidence: number;
  sop_id: string | null;
  current_step_id: string | null;
  steps: StepEvent[];
  evidence: EvidenceItem[];
  logs: LogEvent[];
};

export type GuidanceUserAction = "next" | "repeat" | "confirm" | "retake";

export type GuidanceResponse = {
  blocked: boolean;
  block_reason?: string;
  step: {
    step_id: string | null;
    title: string;
    instructions: string;
    look_for: string;
    safety_notes: string;
  };
  kit_checklist: {
    label: string;
    present: boolean;
    confidence: number;
    required: boolean;
  }[];
  next_actions: string[];
  evidence_prompt: string | null;
  escalate: boolean;
};

export type ReportOutput = {
  session_id: string;
  generated_at: string;
  summary: { ar: string; en: string };
  issues: string[];
  risk_flags: string[];
  steps_completed: {
    step_id: string;
    result: StepResult;
    suggested_at: string;
    confirmed_at?: string;
    notes?: string;
  }[];
  evidence_count: number;
};
