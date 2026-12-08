import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { workflowStepInputSchema } from "@/lib/validation/schemas";
import { recordAuditLog } from "@/lib/security/audit";

const patchWorkflowSchema = z.object({
  name: z.string().min(2).max(140).optional(),
  description: z.string().max(1000).nullable().optional(),
  isActive: z.boolean().optional(),
  steps: z.array(workflowStepInputSchema).min(1).max(20).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireApiContext("workflows:manage");
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = patchWorkflowSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid workflow update." },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = await db.query.workflows.findFirst({
      where: and(
        eq(schema.workflows.id, id),
        eq(schema.workflows.companyId, ctx.company.id)
      ),
    });

    if (!existing) {
      return NextResponse.json({ error: "Workflow not found." }, { status: 404 });
    }

    await db.transaction(async (tx) => {
      const nextActive =
        parsed.data.isActive !== undefined ? parsed.data.isActive : existing.isActive;

      await tx
        .update(schema.workflows)
        .set({
          name: parsed.data.name ?? existing.name,
          description:
            parsed.data.description !== undefined
              ? parsed.data.description
              : existing.description,
          isActive: nextActive,
          status: nextActive ? "active" : "paused",
          updatedAt: new Date(),
        })
        .where(eq(schema.workflows.id, existing.id));

      if (parsed.data.steps) {
        await tx
          .delete(schema.workflowSteps)
          .where(eq(schema.workflowSteps.workflowId, existing.id));

        await tx.insert(schema.workflowSteps).values(
          parsed.data.steps.map((s, idx) => ({
            workflowId: existing.id,
            companyId: ctx.company.id,
            stepOrder: idx + 1,
            name: s.name,
            stepType: s.stepType,
            config: s.config,
          }))
        );
      }
    });

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "workflow.updated",
      resourceType: "workflow",
      resourceId: existing.id,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireApiContext("workflows:manage");
    const { id } = await context.params;
    const db = getDb();

    const existing = await db.query.workflows.findFirst({
      where: and(
        eq(schema.workflows.id, id),
        eq(schema.workflows.companyId, ctx.company.id)
      ),
    });

    if (!existing) {
      return NextResponse.json({ error: "Workflow not found." }, { status: 404 });
    }

    await db
      .delete(schema.workflows)
      .where(and(eq(schema.workflows.id, id), eq(schema.workflows.companyId, ctx.company.id)));

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "workflow.deleted",
      resourceType: "workflow",
      resourceId: id,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
