import { NextResponse } from "next/server";
import { and, desc, eq, lte } from "drizzle-orm";
import { getDb, schema, isDatabaseConfigured } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { isOpenAIConfigured } from "@/lib/ai/openai";
import { deleteCompanyBlob, isBlobConfigured } from "@/lib/storage/blob";
import { isTransactionalEmailConfigured } from "@/lib/email/provider";
import { processPendingJobs } from "@/lib/workflows/engine";
import { recordAuditLog } from "@/lib/security/audit";

export async function GET() {
  try {
    const ctx = await requireApiContext("admin:access");
    const db = getDb();

    const [auditLogs, jobs, members, docs] = await Promise.all([
      db.query.auditLogs.findMany({
        where: eq(schema.auditLogs.companyId, ctx.company.id),
        orderBy: [desc(schema.auditLogs.createdAt)],
        limit: 50,
      }),
      db.query.backgroundJobs.findMany({
        where: eq(schema.backgroundJobs.companyId, ctx.company.id),
        orderBy: [desc(schema.backgroundJobs.createdAt)],
        limit: 40,
      }),
      db.query.companyMembers.findMany({
        where: eq(schema.companyMembers.companyId, ctx.company.id),
      }),
      db.query.documents.findMany({
        where: eq(schema.documents.companyId, ctx.company.id),
      }),
    ]);

    return NextResponse.json({
      company: ctx.company,
      stats: {
        memberCount: members.length,
        documentCount: docs.length,
        pendingJobs: jobs.filter((j) => j.status === "pending").length,
        failedJobs: jobs.filter((j) => j.status === "failed").length,
      },
      integrations: {
        database: isDatabaseConfigured(),
        openai: isOpenAIConfigured(),
        blobStorage: isBlobConfigured(),
        transactionalEmail: isTransactionalEmailConfigured(),
        cronSecret: Boolean(process.env.CRON_SECRET),
      },
      auditLogs,
      jobs,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireApiContext("admin:access");
    const body = await request.json().catch(() => ({}));
    const db = getDb();

    if (body?.action === "process_jobs") {
      const result = await processPendingJobs(15, ctx.company.id);
      return NextResponse.json({ ok: true, result });
    }

    if (body?.action === "retry_job" && typeof body?.jobId === "string") {
      await db
        .update(schema.backgroundJobs)
        .set({
          status: "pending",
          scheduledFor: new Date(),
          lastError: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schema.backgroundJobs.id, body.jobId),
            eq(schema.backgroundJobs.companyId, ctx.company.id)
          )
        );
      const result = await processPendingJobs(5, ctx.company.id);
      return NextResponse.json({ ok: true, result });
    }

    if (body?.action === "run_retention") {
      const now = new Date();
      const expired = await db.query.documents.findMany({
        where: and(
          eq(schema.documents.companyId, ctx.company.id),
          lte(schema.documents.retentionExpiresAt, now)
        ),
      });

      let deletedCount = 0;
      for (const doc of expired) {
        if (isBlobConfigured() && doc.blobUrl) {
          await deleteCompanyBlob(doc.blobUrl).catch(() => {});
        }
        await db
          .delete(schema.documents)
          .where(
            and(
              eq(schema.documents.id, doc.id),
              eq(schema.documents.companyId, ctx.company.id)
            )
          );
        deletedCount += 1;
      }

      await recordAuditLog({
        companyId: ctx.company.id,
        actorUserId: ctx.user.id,
        action: "admin.retention_cleanup",
        resourceType: "document",
        metadata: { deletedCount },
      });

      return NextResponse.json({ ok: true, deletedCount });
    }

    return NextResponse.json({ error: "Unsupported admin action." }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
