import { getCompanyUsageSummary, requirePageContext } from "@/lib/auth/session";
import { SUBSCRIPTION_PLANS, type PlanTier } from "@/lib/billing/plans";
import { SubscriptionClient } from "@/components/subscription/subscription-client";

export const dynamic = "force-dynamic";

export default async function SubscriptionPage() {
  const ctx = await requirePageContext();
  const summary = await getCompanyUsageSummary(ctx.company.id);

  const sub = summary.subscription;
  const currentPlan = (sub?.plan ?? "free") as PlanTier;

  return (
    <SubscriptionClient
      currentPlan={currentPlan}
      status={sub?.status ?? "active"}
      requestedPlan={sub?.requestedPlan ?? null}
      usage={summary.usage}
      limits={{
        documents: sub?.monthlyDocumentLimit ?? 25,
        aiRequests: sub?.monthlyAiRequestLimit ?? 100,
        workflows: sub?.monthlyWorkflowRunLimit ?? 100,
        storageMb: sub?.storageLimitMb ?? 250,
      }}
      plans={Object.values(SUBSCRIPTION_PLANS)}
      role={ctx.role}
    />
  );
}
