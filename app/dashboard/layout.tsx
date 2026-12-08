import { desc, eq } from "drizzle-orm";
import { requirePageContext, getCompanyUsageSummary } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";
import { DashboardShell } from "@/components/dashboard/shell";
import { SUBSCRIPTION_PLANS, type PlanTier } from "@/lib/billing/plans";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requirePageContext();
  const db = getDb();

  const [usageSummary, notifications] = await Promise.all([
    getCompanyUsageSummary(ctx.company.id),
    db.query.notifications.findMany({
      where: eq(schema.notifications.companyId, ctx.company.id),
      orderBy: [desc(schema.notifications.createdAt)],
      limit: 12,
    }),
  ]);

  const planTier = (usageSummary.subscription?.plan ?? "free") as PlanTier;
  const planName = SUBSCRIPTION_PLANS[planTier]?.name ?? "Free";

  return (
    <DashboardShell
      user={ctx.user}
      company={{ id: ctx.company.id, name: ctx.company.name }}
      role={ctx.role}
      planName={planName}
      notifications={notifications.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        type: n.type,
        linkUrl: n.linkUrl,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      }))}
    >
      {children}
    </DashboardShell>
  );
}
