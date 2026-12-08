import { asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requirePageContext } from "@/lib/auth/session";
import { WorkflowsClient, type WorkflowItem } from "@/components/workflows/workflows-client";

export const dynamic = "force-dynamic";

export default async function WorkflowsPage() {
  const ctx = await requirePageContext();
  const db = getDb();

  const [workflowRows, stepRows, runRows] = await Promise.all([
    db.query.workflows.findMany({
      where: eq(schema.workflows.companyId, ctx.company.id),
      orderBy: [desc(schema.workflows.createdAt)],
    }),
    db.query.workflowSteps.findMany({
      where: eq(schema.workflowSteps.companyId, ctx.company.id),
      orderBy: [asc(schema.workflowSteps.stepOrder)],
    }),
    db.query.workflowRuns.findMany({
      where: eq(schema.workflowRuns.companyId, ctx.company.id),
      orderBy: [desc(schema.workflowRuns.createdAt)],
      limit: 50,
    }),
  ]);

  const serialized: WorkflowItem[] = workflowRows.map((w) => ({
    id: w.id,
    name: w.name,
    description: w.description,
    triggerType: w.triggerType,
    status: w.status,
    isActive: w.isActive,
    totalRuns: w.totalRuns,
    successfulRuns: w.successfulRuns,
    failedRuns: w.failedRuns,
    steps: stepRows
      .filter((s) => s.workflowId === w.id)
      .map((s) => ({
        id: s.id,
        stepOrder: s.stepOrder,
        name: s.name,
        stepType: s.stepType as WorkflowItem["steps"][number]["stepType"],
        config: s.config,
      })),
    runs: runRows
      .filter((r) => r.workflowId === w.id)
      .map((r) => ({
        id: r.id,
        workflowId: r.workflowId,
        status: r.status,
        currentStepOrder: r.currentStepOrder,
        errorMessage: r.errorMessage,
        retryCount: r.retryCount,
        stepLogs: r.stepLogs,
        createdAt: r.createdAt.toISOString(),
      })),
  }));

  return <WorkflowsClient initialWorkflows={serialized} role={ctx.role} />;
}
