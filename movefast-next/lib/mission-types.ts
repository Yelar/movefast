export type WorkerLanguage = "en" | "ar" | "hi" | "ur" | "tl";

export type AnnotationBox = {
  id: string;
  label: string;
  confidence: number;
  bbox: [number, number, number, number]; // normalized x,y,w,h
  score: number;
  ts: string;
};

export type WalkthroughTurn = {
  turn_id: string;
  ts: string;
  instruction: string;
  safety_note: string;
  focus_targets: string[];
  transcript?: string;
  annotation_count: number;
};

export type MissionSession = {
  mission_id: string;
  supervisor_prompt: string;
  language: WorkerLanguage;
  site_id: string;
  worker_id: string;
  created_at: string;
  updated_at: string;
  turns: WalkthroughTurn[];
  annotation_history: AnnotationBox[];
  keyframes: string[];
  final_summary?: string;
};

export type WalkthroughStepResponse = {
  instruction: string;
  safety_note: string;
  focus_targets: string[];
  language: WorkerLanguage;
  model: string;
};
