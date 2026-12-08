import { desc, eq, gte, and } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requirePageContext, getCompanyUsageSummary } from "@/lib/auth/session";
import { isOpenAIConfigured } from "@/lib/ai/openai";
import { isBlobConfigured } from "@/lib/storage/blob";
import { OverviewClient } from "@/components/dashboard/overview-client";

export const dynamic = "force-dynamic";

async function loadOverviewData(companyId: string) {
  const db = getDb();
  const nowMs = Date.now();
  const sevenDaysAgo = new Date(nowMs - 6 * 24 * 60 * 60 * 1000);

  const [docs, emails, runs, workflows, auditLogs, usageSummary] = await Promise.all([
    db.query.documents.findMany({
      where: eq(schema.documents.companyId, companyId),
    }),
    db.query.emails.findMany({
      where: eq(schema.emails.companyId, companyId),
    }),
    db.query.workflowRuns.findMany({
      where: eq(schema.workflowRuns.companyId, companyId),
    }),
    db.query.workflows.findMany({
      where: eq(schema.workflows.companyId, companyId),
      orderBy: [desc(schema.workflows.createdAt)],
      limit: 6,
    }),
    db.query.auditLogs.findMany({
      where: eq(schema.auditLogs.companyId, companyId),
      orderBy: [desc(schema.auditLogs.createdAt)],
      limit: 6,
    }),
    getCompanyUsageSummary(companyId),
  ]);

  const recentRuns = runs.filter((r) => r.createdAt >= sevenDaysAgo);
  const completedRunsCount = runs.filter((r) => r.status === "completed").length;
  const finishedRunsCount = runs.filter(
    (r) => r.status === "completed" || r.status === "failed"
  ).length;

  const successRate =
    finishedRunsCount > 0
      ? Number(((completedRunsCount / finishedRunsCount) * 100).toFixed(1))
      : null;

  const estimatedHoursSaved = Number(
    ((docs.length * 12 + emails.length * 6 + completedRunsCount * 8) / 60).toFixed(1)
  );

  const dayBuckets: Array<{ date: string; completed: number; pendingOrFailed: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(nowMs - i * 24 * 60 * 60 * 1000);
    const isoDay = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { weekday: "short" });
    const dayRuns = recentRuns.filter(
      (r) => r.createdAt.toISOString().slice(0, 10) === isoDay
    );
    dayBuckets.push({
      date: label,
      completed: dayRuns.filter((r) => r.status === "completed").length,
      pendingOrFailed: dayRuns.filter((r) => r.status !== "completed").length,
    });
  }

  return {
    metrics: {
      documentsProcessed: docs.length,
      automatedTasks: completedRunsCount + emails.length,
      estimatedHoursSaved,
      workflowSuccessRate: successRate,
      totalWorkflowRuns: runs.length,
    },
    chartData: dayBuckets,
    recentActivity: auditLogs.map((a) => ({
      id: a.id,
      action: a.action,
      resourceType: a.resourceType,
      createdAt: a.createdAt.toISOString(),
    })),
    activeWorkflows: workflows.map((w) => ({
      id: w.id,
      name: w.name,
      totalRuns: w.totalRuns,
      status: w.status,
      isActive: w.isActive,
    })),
    usage: {
      documentsProcessed: usageSummary.usage.documentsProcessed,
      documentLimit: usageSummary.subscription?.monthlyDocumentLimit ?? 25,
      workflowExecutions: usageSummary.usage.workflowExecutions,
      workflowLimit: usageSummary.subscription?.monthlyWorkflowRunLimit ?? 100,
      aiRequests: usageSummary.usage.aiRequests,
      aiLimit: usageSummary.subscription?.monthlyAiRequestLimit ?? 100,
      storageUsedBytes: usageSummary.usage.storageUsedBytes,
      storageLimitMb: usageSummary.subscription?.storageLimitMb ?? 250,
    },
  };
}

export default async function DashboardOverviewPage() {
  const ctx = await requirePageContext();
  const data = await loadOverviewData(ctx.company.id);

  // Silence unused import warning for and/gte if needed
  void and;
  void gte;

  return (
    <OverviewClient
      userName={ctx.user.name}
      companyName={ctx.company.name}
      metrics={data.metrics}
      chartData={data.chartData}
      recentActivity={data.recentActivity}
      activeWorkflows={data.activeWorkflows}
      usage={data.usage}
      integrationsReady={{
        openai: isOpenAIConfigured(),
        blob: isBlobConfigured(),
      }}
    />
  );
}
