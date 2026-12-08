import { and, asc, eq, lte, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { createNotification, recordAuditLog } from "@/lib/security/audit";
import { incrementUsage } from "@/lib/billing/plans";
import { processDocumentPipeline } from "@/lib/documents/processor";

export async function enqueueBackgroundJob(params: {
  companyId: string;
  jobType: "document_process" | "workflow_run" | "retention_cleanup";
  payload: Record<string, unknown>;
  maxAttempts?: number;
}) {
  const db = getDb();
  const [job] = await db
    .insert(schema.backgroundJobs)
    .values({
      companyId: params.companyId,
      jobType: params.jobType,
      status: "pending",
      payload: params.payload,
      maxAttempts: params.maxAttempts ?? 3,
      scheduledFor: new Date(),
    })
    .returning();
  return job;
}

export async function executeWorkflowRun(params: {
  companyId: string;
  workflowId: string;
  runId: string;
  actorUserId?: string | null;
}) {
  const db = getDb();

  const workflow = await db.query.workflows.findFirst({
    where: and(
      eq(schema.workflows.id, params.workflowId),
      eq(schema.workflows.companyId, params.companyId)
    ),
  });

  if (!workflow) {
    throw new Error("Workflow not found for company.");
  }

  const steps = await db.query.workflowSteps.findMany({
    where: and(
      eq(schema.workflowSteps.workflowId, workflow.id),
      eq(schema.workflowSteps.companyId, params.companyId)
    ),
    orderBy: [asc(schema.workflowSteps.stepOrder)],
  });

  const existingRun = await db.query.workflowRuns.findFirst({
    where: and(
      eq(schema.workflowRuns.id, params.runId),
      eq(schema.workflowRuns.companyId, params.companyId)
    ),
  });

  if (!existingRun) {
    throw new Error("Workflow run not found.");
  }

  const startedAt = existingRun.startedAt ?? new Date();
  await db
    .update(schema.workflowRuns)
    .set({
      status: "running",
      startedAt,
      errorMessage: null,
      updatedAt: new Date(),
    })
    .where(eq(schema.workflowRuns.id, existingRun.id));

  const logs: Array<{
    stepOrder: number;
    name: string;
    status: string;
    message: string;
    timestamp: string;
  }> = [];

  try {
    let pausedForApproval = false;

    for (const step of steps) {
      const nowIso = new Date().toISOString();

      if (step.stepType === "approval" && existingRun.inputPayload?.approved !== true) {
        logs.push({
          stepOrder: step.stepOrder,
          name: step.name,
          status: "awaiting_approval",
          message: "Paused for human approval before continuing downstream steps.",
          timestamp: nowIso,
        });

        await db
          .update(schema.workflowRuns)
          .set({
            status: "awaiting_approval",
            currentStepOrder: step.stepOrder,
            stepLogs: logs,
            updatedAt: new Date(),
          })
          .where(eq(schema.workflowRuns.id, existingRun.id));

        await createNotification({
          companyId: params.companyId,
          userId: params.actorUserId ?? null,
          title: `Approval required: ${workflow.name}`,
          message: `Step "${step.name}" is awaiting human review.`,
          type: "warning",
          linkUrl: "/dashboard/workflows",
        });

        pausedForApproval = true;
        break;
      }

      if (
        (step.stepType === "ai_extract" || step.stepType === "ai_classify") &&
        typeof existingRun.inputPayload?.documentId === "string"
      ) {
        await processDocumentPipeline({
          companyId: params.companyId,
          documentId: existingRun.inputPayload.documentId,
          actorUserId: params.actorUserId ?? null,
        });
      }

      logs.push({
        stepOrder: step.stepOrder,
        name: step.name,
        status: "completed",
        message: `Executed ${step.stepType} step successfully.`,
        timestamp: nowIso,
      });
    }

    if (!pausedForApproval) {
      await db.transaction(async (tx) => {
        await tx
          .update(schema.workflowRuns)
          .set({
            status: "completed",
            currentStepOrder: steps.length,
            stepLogs: logs,
            completedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(schema.workflowRuns.id, existingRun.id));

        await tx
          .update(schema.workflows)
          .set({
            totalRuns: sql`${schema.workflows.totalRuns} + 1`,
            successfulRuns: sql`${schema.workflows.successfulRuns} + 1`,
            updatedAt: new Date(),
          })
          .where(eq(schema.workflows.id, workflow.id));
      });

      await incrementUsage(params.companyId, { workflowExecutions: 1 });
      await createNotification({
        companyId: params.companyId,
        userId: params.actorUserId ?? null,
        title: `Workflow completed: ${workflow.name}`,
        message: `Executed ${steps.length} workflow step(s) successfully.`,
        type: "success",
        linkUrl: "/dashboard/workflows",
      });
    }

    await recordAuditLog({
      companyId: params.companyId,
      actorUserId: params.actorUserId ?? null,
      action: pausedForApproval ? "workflow.run.awaiting_approval" : "workflow.run.completed",
      resourceType: "workflow_run",
      resourceId: existingRun.id,
      metadata: { workflowId: workflow.id },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Workflow execution failed";
    logs.push({
      stepOrder: existingRun.currentStepOrder,
      name: "Execution error",
      status: "failed",
      message,
      timestamp: new Date().toISOString(),
    });

    await db.transaction(async (tx) => {
      await tx
        .update(schema.workflowRuns)
        .set({
          status: "failed",
          stepLogs: logs,
          errorMessage: message,
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(schema.workflowRuns.id, existingRun.id));

      await tx
        .update(schema.workflows)
        .set({
          totalRuns: sql`${schema.workflows.totalRuns} + 1`,
          failedRuns: sql`${schema.workflows.failedRuns} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(schema.workflows.id, workflow.id));
    });

    await incrementUsage(params.companyId, { workflowExecutions: 1 });
    await createNotification({
      companyId: params.companyId,
      userId: params.actorUserId ?? null,
      title: `Workflow failed: ${workflow.name}`,
      message,
      type: "error",
      linkUrl: "/dashboard/workflows",
    });

    throw err;
  }
}

export async function processPendingJobs(limit = 10, companyIdFilter?: string) {
  const db = getDb();
  const now = new Date();

  const conditions = [
    eq(schema.backgroundJobs.status, "pending"),
    lte(schema.backgroundJobs.scheduledFor, now),
  ];
  if (companyIdFilter) {
    conditions.push(eq(schema.backgroundJobs.companyId, companyIdFilter));
  }

  const jobs = await db.query.backgroundJobs.findMany({
    where: and(...conditions),
    orderBy: [asc(schema.backgroundJobs.scheduledFor)],
    limit,
  });

  const summary = { processed: 0, succeeded: 0, failed: 0 };

  for (const job of jobs) {
    summary.processed += 1;
    await db
      .update(schema.backgroundJobs)
      .set({
        status: "running",
        startedAt: new Date(),
        attempts: job.attempts + 1,
        updatedAt: new Date(),
      })
      .where(eq(schema.backgroundJobs.id, job.id));

    try {
      if (job.jobType === "workflow_run") {
        const workflowId = String(job.payload.workflowId ?? "");
        const runId = String(job.payload.runId ?? "");
        const actorUserId =
          typeof job.payload.actorUserId === "string" ? job.payload.actorUserId : null;
        await executeWorkflowRun({
          companyId: job.companyId,
          workflowId,
          runId,
          actorUserId,
        });
      } else if (job.jobType === "document_process") {
        const documentId = String(job.payload.documentId ?? "");
        const actorUserId =
          typeof job.payload.actorUserId === "string" ? job.payload.actorUserId : null;
        await processDocumentPipeline({
          companyId: job.companyId,
          documentId,
          actorUserId,
        });
      }

      await db
        .update(schema.backgroundJobs)
        .set({
          status: "completed",
          completedAt: new Date(),
          lastError: null,
          updatedAt: new Date(),
        })
        .where(eq(schema.backgroundJobs.id, job.id));
      summary.succeeded += 1;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Job failed";
      const nextAttempts = job.attempts + 1;
      const shouldRetry = nextAttempts < job.maxAttempts;

      await db
        .update(schema.backgroundJobs)
        .set({
          status: shouldRetry ? "pending" : "failed",
          lastError: errorMessage,
          scheduledFor: shouldRetry
            ? new Date(Date.now() + nextAttempts * 60_000)
            : job.scheduledFor,
          completedAt: shouldRetry ? null : new Date(),
          updatedAt: new Date(),
        })
        .where(eq(schema.backgroundJobs.id, job.id));
      summary.failed += 1;
    }
  }

  return summary;
}
