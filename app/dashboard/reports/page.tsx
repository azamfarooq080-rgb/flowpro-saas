import { and, desc, eq, gte } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requirePageContext } from "@/lib/auth/session";
import { ReportsClient } from "@/components/reports/reports-client";

export const dynamic = "force-dynamic";

async function loadReportsData(companyId: string) {
  const db = getDb();
  const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [docs, invoices, emails, runs, aiResults, usageRows] = await Promise.all([
    db.query.documents.findMany({
      where: and(
        eq(schema.documents.companyId, companyId),
        gte(schema.documents.createdAt, startDate)
      ),
    }),
    db.query.invoices.findMany({
      where: and(
        eq(schema.invoices.companyId, companyId),
        gte(schema.invoices.createdAt, startDate)
      ),
    }),
    db.query.emails.findMany({
      where: and(
        eq(schema.emails.companyId, companyId),
        gte(schema.emails.createdAt, startDate)
      ),
    }),
    db.query.workflowRuns.findMany({
      where: and(
        eq(schema.workflowRuns.companyId, companyId),
        gte(schema.workflowRuns.createdAt, startDate)
      ),
    }),
    db.query.aiResults.findMany({
      where: and(
        eq(schema.aiResults.companyId, companyId),
        gte(schema.aiResults.createdAt, startDate)
      ),
    }),
    db.query.usageRecords.findMany({
      where: eq(schema.usageRecords.companyId, companyId),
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
  const estimatedHoursSaved = Number(
    ((docs.length * 12 + emails.length * 6 + completedRuns * 8) / 60).toFixed(1)
  );

  const bucketMap = new Map<
    string,
    {
      period: string;
      documents: number;
      workflowsCompleted: number;
      workflowsFailed: number;
      emails: number;
    }
  >();

  const ensureBucket = (d: Date) => {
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

  for (const d of docs) ensureBucket(d.createdAt).documents += 1;
  for (const e of emails) ensureBucket(e.createdAt).emails += 1;
  for (const r of runs) {
    const b = ensureBucket(r.createdAt);
    if (r.status === "completed") b.workflowsCompleted += 1;
    if (r.status === "failed") b.workflowsFailed += 1;
  }

  return {
    range: "30d",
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
    timeline: Array.from(bucketMap.values()).sort((a, b) =>
      a.period.localeCompare(b.period)
    ),
    monthlyUsage: usageRows.map((u) => ({
      periodKey: u.periodKey,
      documentsProcessed: u.documentsProcessed,
      aiRequests: u.aiRequests,
      workflowExecutions: u.workflowExecutions,
      storageUsedBytes: u.storageUsedBytes,
    })),
  };
}

export default async function ReportsPage() {
  const ctx = await requirePageContext();
  const initialData = await loadReportsData(ctx.company.id);

  return <ReportsClient role={ctx.role} initialData={initialData} />;
}
