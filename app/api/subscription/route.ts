import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getCompanyUsageSummary, requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { subscriptionPlanRequestSchema } from "@/lib/validation/schemas";
import { SUBSCRIPTION_PLANS } from "@/lib/billing/plans";
import { recordAuditLog } from "@/lib/security/audit";

export async function GET() {
  try {
    const ctx = await requireApiContext("billing:read");
    const summary = await getCompanyUsageSummary(ctx.company.id);
    return NextResponse.json({
      subscription: summary.subscription,
      usage: summary.usage,
      plans: Object.values(SUBSCRIPTION_PLANS),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireApiContext("billing:manage");
    const body = await request.json().catch(() => ({}));
    const parsed = subscriptionPlanRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid plan selection." },
        { status: 400 }
      );
    }

    const db = getDb();
    const requested = parsed.data.requestedPlan;

    if (requested === "free") {
      const freeDef = SUBSCRIPTION_PLANS.free;
      await db
        .update(schema.subscriptions)
        .set({
          plan: "free",
          requestedPlan: null,
          status: "active",
          monthlyDocumentLimit: freeDef.monthlyDocumentLimit,
          monthlyAiRequestLimit: freeDef.monthlyAiRequestLimit,
          monthlyWorkflowRunLimit: freeDef.monthlyWorkflowRunLimit,
          storageLimitMb: freeDef.storageLimitMb,
          updatedAt: new Date(),
        })
        .where(eq(schema.subscriptions.companyId, ctx.company.id));

      await recordAuditLog({
        companyId: ctx.company.id,
        actorUserId: ctx.user.id,
        action: "subscription.downgraded_to_free",
        resourceType: "subscription",
      });

      return NextResponse.json({
        ok: true,
        activated: true,
        message: "Workspace switched to the Free plan.",
      });
    }

    // Paid upgrades require an external payment provider (e.g., Stripe checkout + webhook confirmation).
    // Never activate paid plans without verified payment confirmation.
    await db
      .update(schema.subscriptions)
      .set({
        requestedPlan: requested,
        status: "pending_upgrade",
        updatedAt: new Date(),
      })
      .where(eq(schema.subscriptions.companyId, ctx.company.id));

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "subscription.upgrade_requested",
      resourceType: "subscription",
      metadata: { requestedPlan: requested },
    });

    return NextResponse.json({
      ok: true,
      activated: false,
      message: `Upgrade request for ${SUBSCRIPTION_PLANS[requested].name} saved as pending. Connect a verified payment provider (such as Stripe Checkout + Webhooks) to process payment and activate paid plan quotas.`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
