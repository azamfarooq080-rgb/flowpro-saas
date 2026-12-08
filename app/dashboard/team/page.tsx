import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requirePageContext } from "@/lib/auth/session";
import { TeamClient, type TeamMemberItem } from "@/components/team/team-client";
import type { CompanyRole } from "@/lib/permissions/rbac";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const ctx = await requirePageContext();
  const db = getDb();

  const rows = await db
    .select({
      id: schema.companyMembers.id,
      userId: schema.companyMembers.userId,
      role: schema.companyMembers.role,
      title: schema.companyMembers.title,
      createdAt: schema.companyMembers.createdAt,
      name: schema.users.name,
      email: schema.users.email,
      emailVerified: schema.users.emailVerified,
    })
    .from(schema.companyMembers)
    .innerJoin(schema.users, eq(schema.companyMembers.userId, schema.users.id))
    .where(eq(schema.companyMembers.companyId, ctx.company.id));

  const serialized: TeamMemberItem[] = rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    name: r.name,
    email: r.email,
    emailVerified: r.emailVerified,
    role: r.role as CompanyRole,
    title: r.title,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <TeamClient
      initialMembers={serialized}
      currentUserId={ctx.user.id}
      currentRole={ctx.role}
    />
  );
}
