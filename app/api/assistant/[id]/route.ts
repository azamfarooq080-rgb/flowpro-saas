import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { recordAuditLog } from "@/lib/security/audit";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireApiContext("assistant:resolve_handoff");
    const { id } = await context.params;
    const db = getDb();

    const conv = await db.query.conversations.findFirst({
      where: and(
        eq(schema.conversations.id, id),
        eq(schema.conversations.companyId, ctx.company.id)
      ),
    });

    if (!conv) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    await db
      .update(schema.conversations)
      .set({
        needsHumanHandoff: false,
        handoffResolvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.conversations.id, conv.id));

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "assistant.handoff_resolved",
      resourceType: "conversation",
      resourceId: conv.id,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
