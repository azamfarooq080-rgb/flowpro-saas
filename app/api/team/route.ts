import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { requireApiContext, getCompanyUsageSummary } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { teamMemberInviteSchema } from "@/lib/validation/schemas";
import { SUBSCRIPTION_PLANS, type PlanTier } from "@/lib/billing/plans";
import { recordAuditLog } from "@/lib/security/audit";

export async function GET() {
  try {
    const ctx = await requireApiContext("team:read");
    const db = getDb();

    const members = await db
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

    return NextResponse.json({ members });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireApiContext("team:manage");
    const body = await request.json().catch(() => ({}));
    const parsed = teamMemberInviteSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid member payload." },
        { status: 400 }
      );
    }

    const db = getDb();
    const currentMembers = await db.query.companyMembers.findMany({
      where: eq(schema.companyMembers.companyId, ctx.company.id),
    });

    const usageSummary = await getCompanyUsageSummary(ctx.company.id);
    const planTier = (usageSummary.subscription?.plan ?? "free") as PlanTier;
    const planDef = SUBSCRIPTION_PLANS[planTier];

    if (currentMembers.length >= planDef.maxMembers) {
      return NextResponse.json(
        {
          error: `Team seat limit (${planDef.maxMembers}) reached for the ${planDef.name} plan.`,
        },
        { status: 402 }
      );
    }

    const emailNormalized = parsed.data.email.trim().toLowerCase();
    let existingUser = await db.query.users.findFirst({
      where: eq(schema.users.email, emailNormalized),
    });

    if (!existingUser) {
      if (!parsed.data.temporaryPassword) {
        return NextResponse.json(
          {
            error:
              "User does not have an account yet. Provide a temporary password (min 8 chars) to provision their account.",
          },
          { status: 400 }
        );
      }

      const signUpRes = await getAuth().api.signUpEmail({
        body: {
          name: parsed.data.name,
          email: emailNormalized,
          password: parsed.data.temporaryPassword,
        },
        asResponse: true,
      });

      if (!signUpRes.ok) {
        const errJson = await signUpRes.json().catch(() => ({}));
        return NextResponse.json(
          { error: errJson.message || "Failed to provision user account." },
          { status: signUpRes.status }
        );
      }

      existingUser = await db.query.users.findFirst({
        where: eq(schema.users.email, emailNormalized),
      });
    }

    if (!existingUser) {
      return NextResponse.json({ error: "User creation failed." }, { status: 500 });
    }

    const alreadyInCompany = await db.query.companyMembers.findFirst({
      where: and(
        eq(schema.companyMembers.companyId, ctx.company.id),
        eq(schema.companyMembers.userId, existingUser.id)
      ),
    });

    if (alreadyInCompany) {
      return NextResponse.json(
        { error: "This user is already a member of your company." },
        { status: 409 }
      );
    }

    const [member] = await db
      .insert(schema.companyMembers)
      .values({
        companyId: ctx.company.id,
        userId: existingUser.id,
        role: parsed.data.role,
        title: parsed.data.title ?? null,
        invitedByUserId: ctx.user.id,
      })
      .returning();

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "team.member_added",
      resourceType: "company_member",
      resourceId: member.id,
      metadata: { role: parsed.data.role, email: emailNormalized },
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
