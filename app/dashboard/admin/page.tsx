import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getDb, schema, isDatabaseConfigured } from "@/lib/db";
import { requirePageContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/rbac";
import { isOpenAIConfigured } from "@/lib/ai/openai";
import { isBlobConfigured } from "@/lib/storage/blob";
import { isTransactionalEmailConfigured } from "@/lib/email/provider";
import { AdminClient } from "@/components/admin/admin-client";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const ctx = await requirePageContext();
  if (!hasPermission(ctx.role, "admin:access")) {
    redirect("/dashboard");
  }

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

  return (
    <AdminClient
      companyName={ctx.company.name}
      stats={{
        memberCount: members.length,
        documentCount: docs.length,
        pendingJobs: jobs.filter((j) => j.status === "pending").length,
        failedJobs: jobs.filter((j) => j.status === "failed").length,
      }}
      integrations={{
        database: isDatabaseConfigured(),
        openai: isOpenAIConfigured(),
        blobStorage: isBlobConfigured(),
        transactionalEmail: isTransactionalEmailConfigured(),
        cronSecret: Boolean(process.env.CRON_SECRET),
      }}
      initialAuditLogs={auditLogs.map((a) => ({
        id: a.id,
        action: a.action,
        resourceType: a.resourceType,
        resourceId: a.resourceId,
        createdAt: a.createdAt.toISOString(),
      }))}
      initialJobs={jobs.map((j) => ({
        id: j.id,
        jobType: j.jobType,
        status: j.status,
        attempts: j.attempts,
        maxAttempts: j.maxAttempts,
        lastError: j.lastError,
        createdAt: j.createdAt.toISOString(),
      }))}
    />
  );
}
