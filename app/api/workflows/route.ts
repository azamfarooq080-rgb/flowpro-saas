import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { workflowCreateSchema } from "@/lib/validation/schemas";
import { recordAuditLog } from "@/lib/security/audit";

export async function GET() {
  try {
    const ctx = await requireApiContext("workflows:read");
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
        limit: 40,
      }),
    ]);

    return NextResponse.json({
      workflows: workflowRows.map((w) => ({
        ...w,
        steps: stepRows.filter((s) => s.workflowId === w.id),
        runs: runRows.filter((r) => r.workflowId === w.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireApiContext("workflows:manage");
    const body = await request.json().catch(() => ({}));
    const parsed = workflowCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid workflow payload." },
        { status: 400 }
      );
    }

    const db = getDb();
    const created = await db.transaction(async (tx) => {
      const [wf] = await tx
        .insert(schema.workflows)
        .values({
          companyId: ctx.company.id,
          createdByUserId: ctx.user.id,
          name: parsed.data.name,
          description: parsed.data.description ?? null,
          triggerType: parsed.data.triggerType,
          isActive: parsed.data.isActive,
          status: parsed.data.isActive ? "active" : "draft",
        })
        .returning();

      const steps = await tx
        .insert(schema.workflowSteps)
        .values(
          parsed.data.steps.map((s, idx) => ({
            workflowId: wf.id,
            companyId: ctx.company.id,
            stepOrder: idx + 1,
            name: s.name,
            stepType: s.stepType,
            config: s.config,
          }))
        )
        .returning();

      return { ...wf, steps, runs: [] };
    });

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "workflow.created",
      resourceType: "workflow",
      resourceId: created.id,
      metadata: { name: created.name },
    });

    return NextResponse.json({ workflow: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
