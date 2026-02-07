import { NextResponse } from "next/server";

import { getReport, getSession } from "@/lib/server-store";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = getSession(id);

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const report = getReport(id);

  return NextResponse.json({ session, report });
}
