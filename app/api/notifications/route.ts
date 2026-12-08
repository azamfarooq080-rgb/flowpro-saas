import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";

export async function GET() {
  try {
    const ctx = await requireApiContext();
    const db = getDb();
    const rows = await db.query.notifications.findMany({
      where: eq(schema.notifications.companyId, ctx.company.id),
      orderBy: [desc(schema.notifications.createdAt)],
      limit: 20,
    });
    return NextResponse.json({ notifications: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireApiContext();
    const db = getDb();
    const body = await request.json().catch(() => ({}));

    if (body?.markAllRead) {
      await db
        .update(schema.notifications)
        .set({ isRead: true, updatedAt: new Date() })
        .where(eq(schema.notifications.companyId, ctx.company.id));
    } else if (typeof body?.id === "string") {
      await db
        .update(schema.notifications)
        .set({ isRead: true, updatedAt: new Date() })
        .where(
          and(
            eq(schema.notifications.id, body.id),
            eq(schema.notifications.companyId, ctx.company.id)
          )
        );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
