import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { processPendingJobs } from "@/lib/workflows/engine";
import { handleApiError } from "@/lib/http/errors";

async function handleProcess(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    const result = await processPendingJobs(25);
    return NextResponse.json({ ok: true, mode: "cron", ...result });
  }

  try {
    const ctx = await requireApiContext("admin:access");
    const result = await processPendingJobs(15, ctx.company.id);
    return NextResponse.json({ ok: true, mode: "admin", ...result });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function GET(request: Request) {
  return handleProcess(request);
}

export async function POST(request: Request) {
  return handleProcess(request);
}
