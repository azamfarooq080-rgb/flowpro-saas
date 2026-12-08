import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";

export type PlanTier = "free" | "starter" | "professional" | "enterprise";

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  monthlyPriceUsd: number | null;
  tagline: string;
  monthlyDocumentLimit: number;
  monthlyAiRequestLimit: number;
  monthlyWorkflowRunLimit: number;
  storageLimitMb: number;
  maxMembers: number;
  features: string[];
}

export const SUBSCRIPTION_PLANS: Record<PlanTier, PlanDefinition> = {
  free: {
    id: "free",
    name: "Free",
    monthlyPriceUsd: 0,
    tagline: "For teams evaluating AI document and workflow automation.",
    monthlyDocumentLimit: 25,
    monthlyAiRequestLimit: 100,
    monthlyWorkflowRunLimit: 100,
    storageLimitMb: 250,
    maxMembers: 3,
    features: [
      "Up to 25 documents / month",
      "100 AI requests / month",
      "100 workflow executions / month",
      "250 MB private Vercel Blob storage",
      "Up to 3 team members",
    ],
  },
  starter: {
    id: "starter",
    name: "Starter",
    monthlyPriceUsd: 49,
    tagline: "For small businesses automating invoices and customer emails.",
    monthlyDocumentLimit: 500,
    monthlyAiRequestLimit: 2000,
    monthlyWorkflowRunLimit: 1500,
    storageLimitMb: 5120,
    maxMembers: 10,
    features: [
      "Up to 500 documents / month",
      "2,000 AI requests / month",
      "1,500 workflow executions / month",
      "5 GB private storage",
      "Up to 10 team members",
      "CSV analytics export",
    ],
  },
  professional: {
    id: "professional",
    name: "Professional",
    monthlyPriceUsd: 149,
    tagline: "For growing firms with multi-step approvals and AI support.",
    monthlyDocumentLimit: 3000,
    monthlyAiRequestLimit: 10000,
    monthlyWorkflowRunLimit: 10000,
    storageLimitMb: 25600,
    maxMembers: 50,
    features: [
      "Up to 3,000 documents / month",
      "10,000 AI requests / month",
      "10,000 workflow executions / month",
      "25 GB private storage",
      "Up to 50 team members",
      "Full audit logs & retention rules",
    ],
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    monthlyPriceUsd: null,
    tagline: "Custom volume, SLA guarantees, and dedicated governance.",
    monthlyDocumentLimit: 25000,
    monthlyAiRequestLimit: 100000,
    monthlyWorkflowRunLimit: 100000,
    storageLimitMb: 102400,
    maxMembers: 500,
    features: [
      "25,000+ documents / month",
      "100,000+ AI requests / month",
      "Unlimited custom workflows",
      "100 GB+ private storage",
      "Dedicated onboarding & SLA",
    ],
  },
};

export function getCurrentPeriodKey(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export async function incrementUsage(
  companyId: string,
  deltas: {
    documentsProcessed?: number;
    aiRequests?: number;
    workflowExecutions?: number;
    storageUsedBytes?: number;
  }
): Promise<void> {
  const db = getDb();
  const periodKey = getCurrentPeriodKey();

  const existing = await db.query.usageRecords.findFirst({
    where: and(
      eq(schema.usageRecords.companyId, companyId),
      eq(schema.usageRecords.periodKey, periodKey)
    ),
  });

  if (!existing) {
    await db
      .insert(schema.usageRecords)
      .values({
        companyId,
        periodKey,
        documentsProcessed: Math.max(0, deltas.documentsProcessed ?? 0),
        aiRequests: Math.max(0, deltas.aiRequests ?? 0),
        workflowExecutions: Math.max(0, deltas.workflowExecutions ?? 0),
        storageUsedBytes: Math.max(0, deltas.storageUsedBytes ?? 0),
      })
      .onConflictDoNothing();
    return;
  }

  await db
    .update(schema.usageRecords)
    .set({
      documentsProcessed: sql`GREATEST(0, ${schema.usageRecords.documentsProcessed} + ${deltas.documentsProcessed ?? 0})`,
      aiRequests: sql`GREATEST(0, ${schema.usageRecords.aiRequests} + ${deltas.aiRequests ?? 0})`,
      workflowExecutions: sql`GREATEST(0, ${schema.usageRecords.workflowExecutions} + ${deltas.workflowExecutions ?? 0})`,
      storageUsedBytes: sql`GREATEST(0, ${schema.usageRecords.storageUsedBytes} + ${deltas.storageUsedBytes ?? 0})`,
      updatedAt: new Date(),
    })
    .where(eq(schema.usageRecords.id, existing.id));
}
