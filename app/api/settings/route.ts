import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema, isDatabaseConfigured } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { companySettingsUpdateSchema } from "@/lib/validation/schemas";
import { isOpenAIConfigured } from "@/lib/ai/openai";
import { isBlobConfigured } from "@/lib/storage/blob";
import { isTransactionalEmailConfigured } from "@/lib/email/provider";
import { recordAuditLog } from "@/lib/security/audit";

export async function GET() {
  try {
    const ctx = await requireApiContext("settings:read");
    return NextResponse.json({
      company: ctx.company,
      user: ctx.user,
      role: ctx.role,
      integrations: {
        database: isDatabaseConfigured(),
        openai: isOpenAIConfigured(),
        blobStorage: isBlobConfigured(),
        transactionalEmail: isTransactionalEmailConfigured(),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireApiContext("settings:manage");
    const body = await request.json().catch(() => ({}));
    const parsed = companySettingsUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings." },
        { status: 400 }
      );
    }

    const db = getDb();
    const [updated] = await db
      .update(schema.companies)
      .set({
        name: parsed.data.name,
        industry: parsed.data.industry ?? ctx.company.industry,
        supportEmail: parsed.data.supportEmail || null,
        knowledgeBaseNotes: parsed.data.knowledgeBaseNotes ?? null,
        retentionDays: parsed.data.retentionDays,
        updatedAt: new Date(),
      })
      .where(eq(schema.companies.id, ctx.company.id))
      .returning();

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "company.settings_updated",
      resourceType: "company",
      resourceId: ctx.company.id,
    });

    return NextResponse.json({ company: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
