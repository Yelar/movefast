import { NextResponse } from "next/server";

import { DEMO_SCENARIOS, DemoScenario } from "@/lib/constants";
import { getMockVisionAnalysis } from "@/lib/mock-vision";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    scenario: string;
    mode: "mock" | "multimodal";
  }>;

  const scenario = (body.scenario ?? "water_meter_good") as DemoScenario;
  const safeScenario = DEMO_SCENARIOS.includes(scenario) ? scenario : "water_meter_good";

  // MVP default mode: deterministic mock output.
  // Optional multimodal mode can be integrated later behind this interface.
  const analysis = getMockVisionAnalysis(safeScenario);

  return NextResponse.json({ analysis, mode: body.mode ?? "mock", scenario: safeScenario });
}
