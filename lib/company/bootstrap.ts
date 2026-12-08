import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { SUBSCRIPTION_PLANS } from "@/lib/billing/plans";
import { recordAuditLog } from "@/lib/security/audit";

function slugifyCompanyName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = crypto.randomUUID().slice(0, 6);
  return `${base || "workspace"}-${suffix}`;
}

export async function provisionCompanyForUser(params: {
  userId: string;
  companyName: string;
  industry?: string;
}) {
  const db = getDb();

  const existingMembership = await db.query.companyMembers.findFirst({
    where: eq(schema.companyMembers.userId, params.userId),
  });
  if (existingMembership) {
    const company = await db.query.companies.findFirst({
      where: eq(schema.companies.id, existingMembership.companyId),
    });
    return { company, membership: existingMembership, created: false };
  }

  const now = new Date();
  const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const freePlan = SUBSCRIPTION_PLANS.free;

  const result = await db.transaction(async (tx) => {
    const [company] = await tx
      .insert(schema.companies)
      .values({
        name: params.companyName.trim(),
        slug: slugifyCompanyName(params.companyName),
        industry: params.industry?.trim() || "Professional Services",
        retentionDays: 365,
      })
      .returning();

    const [membership] = await tx
      .insert(schema.companyMembers)
      .values({
        companyId: company.id,
        userId: params.userId,
        role: "owner",
        title: "Workspace Owner",
      })
      .returning();

    await tx.insert(schema.subscriptions).values({
      companyId: company.id,
      plan: "free",
      status: "active",
      paymentProvider: "none",
      monthlyDocumentLimit: freePlan.monthlyDocumentLimit,
      monthlyAiRequestLimit: freePlan.monthlyAiRequestLimit,
      monthlyWorkflowRunLimit: freePlan.monthlyWorkflowRunLimit,
      storageLimitMb: freePlan.storageLimitMb,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
    });

    // Seed two starter workflow blueprints (paused/draft until activated by user)
    const [invoiceWorkflow] = await tx
      .insert(schema.workflows)
      .values({
        companyId: company.id,
        createdByUserId: params.userId,
        name: "Invoice Extraction & Approval",
        description:
          "Extracts invoice fields with AI, validates totals, pauses for manager approval, and notifies finance.",
        triggerType: "document_upload",
        status: "active",
        isActive: true,
      })
      .returning();

    await tx.insert(schema.workflowSteps).values([
      {
        workflowId: invoiceWorkflow.id,
        companyId: company.id,
        stepOrder: 1,
        name: "Invoice Upload",
        stepType: "trigger",
        config: { acceptedTypes: ["application/pdf", "image/jpeg", "image/png"] },
      },
      {
        workflowId: invoiceWorkflow.id,
        companyId: company.id,
        stepOrder: 2,
        name: "Extract Information (AI)",
        stepType: "ai_extract",
        config: { schema: "invoice" },
      },
      {
        workflowId: invoiceWorkflow.id,
        companyId: company.id,
        stepOrder: 3,
        name: "Validate Fields",
        stepType: "validate",
        config: { requireTotal: true },
      },
      {
        workflowId: invoiceWorkflow.id,
        companyId: company.id,
        stepOrder: 4,
        name: "Request Human Approval",
        stepType: "approval",
        config: { minRole: "manager" },
      },
      {
        workflowId: invoiceWorkflow.id,
        companyId: company.id,
        stepOrder: 5,
        name: "Save Invoice Record",
        stepType: "save_record",
        config: { target: "invoices" },
      },
      {
        workflowId: invoiceWorkflow.id,
        companyId: company.id,
        stepOrder: 6,
        name: "Notify Team",
        stepType: "notify",
        config: { channel: "in_app" },
      },
    ]);

    const [emailWorkflow] = await tx
      .insert(schema.workflows)
      .values({
        companyId: company.id,
        createdByUserId: params.userId,
        name: "Inbound Email Triage & Reply Draft",
        description:
          "Classifies incoming messages into Support/Sales/Billing, assigns department, and drafts a reply for human approval.",
        triggerType: "email_received",
        status: "draft",
        isActive: false,
      })
      .returning();

    await tx.insert(schema.workflowSteps).values([
      {
        workflowId: emailWorkflow.id,
        companyId: company.id,
        stepOrder: 1,
        name: "New Email Received",
        stepType: "trigger",
        config: {},
      },
      {
        workflowId: emailWorkflow.id,
        companyId: company.id,
        stepOrder: 2,
        name: "Classify Email (AI)",
        stepType: "ai_classify",
        config: {},
      },
      {
        workflowId: emailWorkflow.id,
        companyId: company.id,
        stepOrder: 3,
        name: "Prepare Suggested Reply",
        stepType: "save_record",
        config: {},
      },
      {
        workflowId: emailWorkflow.id,
        companyId: company.id,
        stepOrder: 4,
        name: "Request Human Approval",
        stepType: "approval",
        config: { minRole: "manager" },
      },
    ]);

    await tx.insert(schema.notifications).values({
      companyId: company.id,
      userId: params.userId,
      title: `Welcome to ${company.name} on FlowPro`,
      message:
        "Your workspace is ready. Upload a document, test email classification, or review your workflows.",
      type: "info",
      linkUrl: "/dashboard/documents",
    });

    return { company, membership, created: true };
  });

  await recordAuditLog({
    companyId: result.company.id,
    actorUserId: params.userId,
    action: "company.created",
    resourceType: "company",
    resourceId: result.company.id,
    metadata: { name: result.company.name },
  });

  return result;
}

export async function getUserPrimaryCompany(userId: string) {
  const db = getDb();
  const membership = await db.query.companyMembers.findFirst({
    where: eq(schema.companyMembers.userId, userId),
  });
  if (!membership) return null;

  const company = await db.query.companies.findFirst({
    where: eq(schema.companies.id, membership.companyId),
  });
  if (!company) return null;

  return {
    company,
    membership,
  };
}

export async function verifyUserBelongsToCompany(userId: string, companyId: string) {
  const db = getDb();
  return db.query.companyMembers.findFirst({
    where: and(
      eq(schema.companyMembers.userId, userId),
      eq(schema.companyMembers.companyId, companyId)
    ),
  });
}
