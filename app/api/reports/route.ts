import { NextResponse } from "next/server";
import { and, desc, eq, gte } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { assertPermission } from "@/lib/permissions/rbac";

function getRangeStart(range: string): Date | null {
  const now = Date.now();
  if (range === "7d") return new Date(now - 7 * 24 * 60 * 60 * 1000);
  if (range === "30d") return new Date(now - 30 * 24 * 60 * 60 * 1000);
  if (range === "90d") return new Date(now - 90 * 24 * 60 * 60 * 1000);
  return null;
}

export async function GET(request: Request) {
  try {
    const ctx = await requireApiContext("reports:read");
    const url = new URL(request.url);
    const range = url.searchParams.get("range") ?? "30d";
    const format = url.searchParams.get("format") ?? "json";

    if (format === "csv") {
      assertPermission(ctx.role, "reports:export");
    }

    const startDate = getRangeStart(range);
    const db = getDb();

    const [docs, invoices, emails, runs, aiResults, usageRows] = await Promise.all([
      db.query.documents.findMany({
        where: and(
          eq(schema.documents.companyId, ctx.company.id),
          startDate ? gte(schema.documents.createdAt, startDate) : undefined
        ),
        orderBy: [desc(schema.documents.createdAt)],
      }),
      db.query.invoices.findMany({
        where: and(
          eq(schema.invoices.companyId, ctx.company.id),
          startDate ? gte(schema.invoices.createdAt, startDate) : undefined
        ),
      }),
      db.query.emails.findMany({
        where: and(
          eq(schema.emails.companyId, ctx.company.id),
          startDate ? gte(schema.emails.createdAt, startDate) : undefined
        ),
      }),
      db.query.workflowRuns.findMany({
        where: and(
          eq(schema.workflowRuns.companyId, ctx.company.id),
          startDate ? gte(schema.workflowRuns.createdAt, startDate) : undefined
        ),
      }),
      db.query.aiResults.findMany({
        where: and(
          eq(schema.aiResults.companyId, ctx.company.id),
          startDate ? gte(schema.aiResults.createdAt, startDate) : undefined
        ),
      }),
      db.query.usageRecords.findMany({
        where: eq(schema.usageRecords.companyId, ctx.company.id),
        orderBy: [desc(schema.usageRecords.periodKey)],
        limit: 12,
      }),
    ]);

    const completedRuns = runs.filter((r) => r.status === "completed").length;
    const failedRuns = runs.filter((r) => r.status === "failed").length;
    const totalTokens = aiResults.reduce(
      (sum, r) => sum + (r.promptTokens ?? 0) + (r.completionTokens ?? 0),
      0
    );

    // Conservative heuristic for estimated hours saved (explicitly labeled as estimate)
    const estimatedMinutesSaved =
      docs.length * 12 + emails.length * 6 + completedRuns * 8;
    const estimatedHoursSaved = Number((estimatedMinutesSaved / 60).toFixed(1));

    // Build daily/monthly series from actual records
    const bucketMap = new Map<
      string,
      { period: string; documents: number; workflowsCompleted: number; workflowsFailed: number; emails: number }
    >();

    const addBucket = (d: Date) => {
      const key = d.toISOString().slice(0, 10);
      if (!bucketMap.has(key)) {
        bucketMap.set(key, {
          period: key,
          documents: 0,
          workflowsCompleted: 0,
          workflowsFailed: 0,
          emails: 0,
        });
      }
      return bucketMap.get(key)!;
    };

    for (const d of docs) addBucket(d.createdAt).documents += 1;
    for (const e of emails) addBucket(e.createdAt).emails += 1;
    for (const r of runs) {
      const b = addBucket(r.createdAt);
      if (r.status === "completed") b.workflowsCompleted += 1;
      if (r.status === "failed") b.workflowsFailed += 1;
    }

    const timeline = Array.from(bucketMap.values()).sort((a, b) =>
      a.period.localeCompare(b.period)
    );

    if (format === "csv") {
      const header = [
        "Metric",
        "Value",
        "Notes",
      ];
      const rows = [
        ["Company", ctx.company.name, "Tenant workspace"],
        ["Date Range", range, "Filter applied"],
        ["Documents Processed", String(docs.length), "Actual DB records"],
        ["Invoices Extracted", String(invoices.length), "Actual DB records"],
        ["Emails Classified", String(emails.length), "Actual DB records"],
        ["Workflows Completed", String(completedRuns), "Actual DB records"],
        ["Failed Workflow Executions", String(failedRuns), "Actual DB records"],
        ["Estimated Time Saved (hours)", String(estimatedHoursSaved), "Estimate: 12m/doc, 6m/email, 8m/run"],
        ["AI Requests Logged", String(aiResults.length), "Actual DB records"],
        ["Total AI Tokens", String(totalTokens), "Prompt + completion tokens"],
      ];

      const csvEscape = (v: string) => `"${v.replace(/"/g, '""')}"`;
      const csv = [header, ...rows]
        .map((r) => r.map(csvEscape).join(","))
        .join("\n");

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="flowpro-report-${range}.csv"`,
        },
      });
    }

    return NextResponse.json({
      range,
      summary: {
        documentsProcessed: docs.length,
        invoicesExtracted: invoices.length,
        emailsClassified: emails.length,
        workflowsCompleted: completedRuns,
        failedWorkflows: failedRuns,
        estimatedHoursSaved,
        aiRequestsCount: aiResults.length,
        totalTokens,
      },
      timeline,
      monthlyUsage: usageRows,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
