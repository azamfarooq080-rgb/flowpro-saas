import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { enqueueBackgroundJob, executeWorkflowRun } from "@/lib/workflows/engine";
import { assertPermission } from "@/lib/permissions/rbac";

const runActionSchema = z.object({
  runId: z.string().uuid(),
  action: z.enum(["approve", "retry"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireApiContext("workflows:run");
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const db = getDb();

    const workflow = await db.query.workflows.findFirst({
      where: and(
        eq(schema.workflows.id, id),
        eq(schema.workflows.companyId, ctx.company.id)
      ),
    });

    if (!workflow) {
      return NextResponse.json({ error: "Workflow not found." }, { status: 404 });
    }

    if (!workflow.isActive) {
      return NextResponse.json(
        { error: "Activate the workflow before executing a run." },
        { status: 400 }
      );
    }

    const [run] = await db
      .insert(schema.workflowRuns)
      .values({
        workflowId: workflow.id,
        companyId: ctx.company.id,
        triggeredByUserId: ctx.user.id,
        status: "queued",
        inputPayload:
          typeof body?.documentId === "string"
            ? { documentId: body.documentId, approved: false }
            : { approved: false },
      })
      .returning();

    const job = await enqueueBackgroundJob({
      companyId: ctx.company.id,
      jobType: "workflow_run",
      payload: {
        workflowId: workflow.id,
        runId: run.id,
        actorUserId: ctx.user.id,
      },
    });

    // Execute immediately unless explicitly queued
    if (body?.mode !== "queue") {
      try {
        await executeWorkflowRun({
          companyId: ctx.company.id,
          workflowId: workflow.id,
          runId: run.id,
          actorUserId: ctx.user.id,
        });
        await db
          .update(schema.backgroundJobs)
          .set({ status: "completed", completedAt: new Date(), updatedAt: new Date() })
          .where(eq(schema.backgroundJobs.id, job.id));
      } catch (err) {
        await db
          .update(schema.backgroundJobs)
          .set({
            status: "failed",
            lastError: err instanceof Error ? err.message : "Run failed",
            updatedAt: new Date(),
          })
          .where(eq(schema.backgroundJobs.id, job.id));
      }
    }

    const refreshed = await db.query.workflowRuns.findFirst({
      where: eq(schema.workflowRuns.id, run.id),
    });

    return NextResponse.json({ run: refreshed, jobId: job.id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireApiContext("workflows:run");
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = runActionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid run action." },
        { status: 400 }
      );
    }

    if (parsed.data.action === "approve") {
      assertPermission(ctx.role, "workflows:manage");
    }

    const db = getDb();
    const run = await db.query.workflowRuns.findFirst({
      where: and(
        eq(schema.workflowRuns.id, parsed.data.runId),
        eq(schema.workflowRuns.workflowId, id),
        eq(schema.workflowRuns.companyId, ctx.company.id)
      ),
    });

    if (!run) {
      return NextResponse.json({ error: "Workflow run not found." }, { status: 404 });
    }

    await db
      .update(schema.workflowRuns)
      .set({
        inputPayload: {
          ...(run.inputPayload ?? {}),
          approved: parsed.data.action === "approve" ? true : run.inputPayload?.approved,
        },
        retryCount: parsed.data.action === "retry" ? run.retryCount + 1 : run.retryCount,
        updatedAt: new Date(),
      })
      .where(eq(schema.workflowRuns.id, run.id));

    await executeWorkflowRun({
      companyId: ctx.company.id,
      workflowId: id,
      runId: run.id,
      actorUserId: ctx.user.id,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
