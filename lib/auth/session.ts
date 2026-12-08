import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getAuth } from "@/lib/auth";
import { getDb, isDatabaseConfigured, schema } from "@/lib/db";
import {
  AuthenticationError,
  assertPermission,
  type CompanyRole,
  type Permission,
} from "@/lib/permissions/rbac";
import { getUserPrimaryCompany, provisionCompanyForUser } from "@/lib/company/bootstrap";

export interface AuthenticatedContext {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image: string | null;
  };
  session: {
    id: string;
    userId: string;
    expiresAt: Date;
  };
  company: typeof schema.companies.$inferSelect;
  membership: typeof schema.companyMembers.$inferSelect;
  role: CompanyRole;
}

export async function getServerContext(): Promise<AuthenticatedContext | null> {
  if (!isDatabaseConfigured()) {
    return null;
  }

  const reqHeaders = await headers();
  const sessionResult = await getAuth().api.getSession({
    headers: reqHeaders,
  });

  if (!sessionResult?.user || !sessionResult?.session) {
    return null;
  }

  const user = sessionResult.user;
  let companyBundle = await getUserPrimaryCompany(user.id);

  // Fallback provisioning if a user was created via raw Better Auth endpoint without a company yet
  if (!companyBundle) {
    const provisioned = await provisionCompanyForUser({
      userId: user.id,
      companyName: `${user.name.split(" ")[0] || "My"}'s Workspace`,
    });
    if (provisioned.company && provisioned.membership) {
      companyBundle = {
        company: provisioned.company,
        membership: provisioned.membership,
      };
    }
  }

  if (!companyBundle) {
    return null;
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
      image: user.image ?? null,
    },
    session: {
      id: sessionResult.session.id,
      userId: sessionResult.session.userId,
      expiresAt: new Date(sessionResult.session.expiresAt),
    },
    company: companyBundle.company,
    membership: companyBundle.membership,
    role: companyBundle.membership.role as CompanyRole,
  };
}

export async function requirePageContext(): Promise<AuthenticatedContext> {
  if (!isDatabaseConfigured()) {
    redirect("/sign-in?error=database_unconfigured");
  }
  const ctx = await getServerContext();
  if (!ctx) {
    redirect("/sign-in");
  }
  return ctx;
}

export async function requireApiContext(permission?: Permission): Promise<AuthenticatedContext> {
  if (!isDatabaseConfigured()) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const ctx = await getServerContext();
  if (!ctx) {
    throw new AuthenticationError("Unauthorized. Please sign in.");
  }

  if (permission) {
    assertPermission(ctx.role, permission);
  }

  return ctx;
}

export async function getCompanyUsageSummary(companyId: string) {
  const db = getDb();
  const subscription = await db.query.subscriptions.findFirst({
    where: eq(schema.subscriptions.companyId, companyId),
  });
  const now = new Date();
  const periodKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const usage = await db.query.usageRecords.findFirst({
    where: (t, { and, eq: eqOp }) =>
      and(eqOp(t.companyId, companyId), eqOp(t.periodKey, periodKey)),
  });

  return {
    subscription: subscription ?? null,
    usage: usage ?? {
      periodKey,
      documentsProcessed: 0,
      aiRequests: 0,
      workflowExecutions: 0,
      storageUsedBytes: 0,
    },
  };
}
