export type WorkerLanguage = "en" | "ar" | "hi" | "ur" | "tl";

export type AnnotationBox = {
  id: string;
  label: string;
  confidence: number;
  bbox: [number, number, number, number]; // normalized x,y,w,h
  score: number;
  ts: string;
};

export type DetectedObject = {
  name: string;
  condition: string;
  confidence: number;
};

export type FrameInsight = {
  insight_id: string;
  ts: string;
  objects: DetectedObject[];
  hazards: string[];
  annotation_summary: string;
  objective_progress: string;
  model: string;
};

export type QATurn = {
  qa_id: string;
  ts: string;
  worker_text: string;
  ai_answer: string;
  model: string;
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

export type MissionReport = {
  summary: string;
  summary_en: string;
  obstacles: string[];
  transcript: QATurn[];
  frame_highlights: FrameInsight[];
};

export type MissionSession = {
  mission_id: string;
  supervisor_prompt: string;
  language: WorkerLanguage;
  site_id: string;
  worker_id: string;
  created_at: string;
  updated_at: string;
  session_state: "CREATED" | "ACTIVE" | "FINISHED";
  turns: WalkthroughTurn[];
  frame_insights: FrameInsight[];
  qa_history: QATurn[];
  annotation_history: AnnotationBox[];
  keyframes: string[];
  final_summary?: string;
  final_report?: MissionReport;
};

export type WalkthroughStepResponse = {
  instruction: string;
  safety_note: string;
  focus_targets: string[];
  language: WorkerLanguage;
  model: string;
};
