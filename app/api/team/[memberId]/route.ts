import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { teamMemberUpdateSchema } from "@/lib/validation/schemas";
import { recordAuditLog } from "@/lib/security/audit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ memberId: string }> }
) {
  try {
    const ctx = await requireApiContext("team:manage");
    const { memberId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = teamMemberUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid role update." },
        { status: 400 }
      );
    }

    const db = getDb();
    const target = await db.query.companyMembers.findFirst({
      where: and(
        eq(schema.companyMembers.id, memberId),
        eq(schema.companyMembers.companyId, ctx.company.id)
      ),
    });

    if (!target) {
      return NextResponse.json({ error: "Team member not found." }, { status: 404 });
    }

    if (target.role === "owner" && parsed.data.role !== "owner") {
      if (ctx.role !== "owner") {
        return NextResponse.json(
          { error: "Only an Owner can change another Owner's role." },
          { status: 403 }
        );
      }
      const owners = await db.query.companyMembers.findMany({
        where: and(
          eq(schema.companyMembers.companyId, ctx.company.id),
          eq(schema.companyMembers.role, "owner")
        ),
      });
      if (owners.length <= 1) {
        return NextResponse.json(
          { error: "Company must have at least one Owner." },
          { status: 400 }
        );
      }
    }

    await db
      .update(schema.companyMembers)
      .set({
        role: parsed.data.role,
        title: parsed.data.title !== undefined ? parsed.data.title : target.title,
        updatedAt: new Date(),
      })
      .where(eq(schema.companyMembers.id, target.id));

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "team.member_updated",
      resourceType: "company_member",
      resourceId: target.id,
      metadata: { role: parsed.data.role },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ memberId: string }> }
) {
  try {
    const ctx = await requireApiContext("team:manage");
    const { memberId } = await context.params;
    const db = getDb();

    const target = await db.query.companyMembers.findFirst({
      where: and(
        eq(schema.companyMembers.id, memberId),
        eq(schema.companyMembers.companyId, ctx.company.id)
      ),
    });

    if (!target) {
      return NextResponse.json({ error: "Team member not found." }, { status: 404 });
    }

    if (target.role === "owner") {
      return NextResponse.json(
        { error: "Workspace Owner cannot be removed directly. Transfer ownership first." },
        { status: 400 }
      );
    }

    await db
      .delete(schema.companyMembers)
      .where(
        and(
          eq(schema.companyMembers.id, memberId),
          eq(schema.companyMembers.companyId, ctx.company.id)
        )
      );

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "team.member_removed",
      resourceType: "company_member",
      resourceId: memberId,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
