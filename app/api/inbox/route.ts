import { NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { emailIngestSchema } from "@/lib/validation/schemas";
import { classifyEmailWithOpenAI } from "@/lib/ai/openai";
import { incrementUsage } from "@/lib/billing/plans";
import { createNotification, recordAuditLog } from "@/lib/security/audit";

const DEMO_SAMPLE_EMAILS = [
  {
    subject: "Invoice #INV-2026-4091 discrepancy on shipping line item",
    senderName: "Sara Jenkins",
    senderEmail: "ap@northstarlogistics.example",
    body: "Hello billing team, we noticed invoice #INV-2026-4091 lists two freight surcharges instead of one. Could you review the PDF and issue an updated statement before Friday?",
    category: "billing" as const,
    priority: "high" as const,
    assignedDepartment: "Billing",
    summary: "Customer reports duplicate freight surcharge on invoice #INV-2026-4091 and requests review before Friday.",
    suggestedReply:
      "Thank you for flagging invoice #INV-2026-4091. Our billing specialist is reviewing the line items against your shipment record and will share an updated statement or clarification shortly.",
  },
  {
    subject: "Requesting enterprise onboarding timeline for 45 users",
    senderName: "David Chen",
    senderEmail: "dchen@pacificrealty.example",
    body: "Hi sales team, we are evaluating automation software for our 45 property managers and would like to know your onboarding timeline and SLA terms.",
    category: "sales" as const,
    priority: "medium" as const,
    assignedDepartment: "Sales",
    summary: "Prospective enterprise customer with 45 seats asking about onboarding timeline and SLA terms.",
    suggestedReply:
      "Thank you for reaching out about onboarding your 45-person team. Let's schedule a brief scoping call to review your workflow requirements and provide accurate onboarding and SLA documentation.",
  },
  {
    subject: "Urgent: Cannot export Q4 compliance report CSV",
    senderName: "Maya Patel",
    senderEmail: "maya@harboraccounting.example",
    body: "We have an audit deadline in 3 hours and our team member with Employee role does not see the CSV export button. Please advise urgently.",
    category: "support" as const,
    priority: "urgent" as const,
    assignedDepartment: "Support",
    summary: "Accounting firm user with Employee role cannot access CSV export ahead of a 3-hour audit deadline.",
    suggestedReply:
      "Thanks for contacting support. CSV report exports require the Manager, Admin, or Owner role for security governance. Please ask your Workspace Admin to either export the report or update the team member's role under Team Management.",
  },
];

export async function GET(request: Request) {
  try {
    const ctx = await requireApiContext("inbox:read");
    const db = getDb();
    const url = new URL(request.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    const category = url.searchParams.get("category")?.trim() ?? "";
    const priority = url.searchParams.get("priority")?.trim() ?? "";

    const emailRows = await db.query.emails.findMany({
      where: and(
        eq(schema.emails.companyId, ctx.company.id),
        q
          ? or(
              ilike(schema.emails.subject, `%${q}%`),
              ilike(schema.emails.senderEmail, `%${q}%`),
              ilike(schema.emails.body, `%${q}%`)
            )
          : undefined
      ),
      orderBy: [desc(schema.emails.receivedAt)],
      limit: 100,
    });

    const classifications = await db.query.emailClassifications.findMany({
      where: eq(schema.emailClassifications.companyId, ctx.company.id),
    });

    const classMap = new Map(classifications.map((c) => [c.emailId, c]));

    const combined = emailRows
      .map((em) => ({
        ...em,
        classification: classMap.get(em.id) ?? null,
      }))
      .filter((item) => {
        if (category && category !== "all" && item.classification?.category !== category) {
          return false;
        }
        if (priority && priority !== "all" && item.classification?.priority !== priority) {
          return false;
        }
        return true;
      });

    return NextResponse.json({
      emails: combined,
      providerConfigured: ctx.company.emailProviderConfigured,
      providerType: ctx.company.emailProviderType,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireApiContext("inbox:classify");
    const body = await request.json().catch(() => ({}));
    const db = getDb();

    if (body?.action === "load_demo") {
      await db.transaction(async (tx) => {
        for (const sample of DEMO_SAMPLE_EMAILS) {
          const [insertedEmail] = await tx
            .insert(schema.emails)
            .values({
              companyId: ctx.company.id,
              subject: sample.subject,
              senderName: sample.senderName,
              senderEmail: sample.senderEmail,
              recipientEmail: ctx.company.supportEmail ?? "inbox@company.local",
              body: sample.body,
              isDemo: true,
              providerSource: "demo_sample",
            })
            .returning();

          await tx.insert(schema.emailClassifications).values({
            emailId: insertedEmail.id,
            companyId: ctx.company.id,
            category: sample.category,
            priority: sample.priority,
            summary: sample.summary,
            assignedDepartment: sample.assignedDepartment,
            suggestedReply: sample.suggestedReply,
            replyStatus: "draft_ready",
          });
        }
      });

      await recordAuditLog({
        companyId: ctx.company.id,
        actorUserId: ctx.user.id,
        action: "inbox.demo_loaded",
        resourceType: "email",
      });

      return NextResponse.json({ ok: true, demoCount: DEMO_SAMPLE_EMAILS.length }, { status: 201 });
    }

    const parsed = emailIngestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email payload." },
        { status: 400 }
      );
    }

    const { data: classification, meta } = await classifyEmailWithOpenAI({
      companyName: ctx.company.name,
      subject: parsed.data.subject,
      senderEmail: parsed.data.senderEmail,
      senderName: parsed.data.senderName,
      body: parsed.data.body,
    });

    const created = await db.transaction(async (tx) => {
      const [email] = await tx
        .insert(schema.emails)
        .values({
          companyId: ctx.company.id,
          subject: parsed.data.subject,
          senderName: parsed.data.senderName ?? null,
          senderEmail: parsed.data.senderEmail,
          recipientEmail: parsed.data.recipientEmail ?? ctx.company.supportEmail ?? null,
          body: parsed.data.body,
          isDemo: false,
          providerSource: "manual_ingest",
        })
        .returning();

      const [cls] = await tx
        .insert(schema.emailClassifications)
        .values({
          emailId: email.id,
          companyId: ctx.company.id,
          category: classification.category,
          priority: classification.priority,
          summary: classification.summary,
          assignedDepartment: classification.assignedDepartment,
          suggestedReply: classification.suggestedReply,
          replyStatus: "draft_ready",
        })
        .returning();

      await tx.insert(schema.aiResults).values({
        companyId: ctx.company.id,
        taskType: "email_classification",
        model: meta.model,
        structuredOutput: classification as unknown as Record<string, unknown>,
        promptTokens: meta.promptTokens,
        completionTokens: meta.completionTokens,
      });

      return { ...email, classification: cls };
    });

    await incrementUsage(ctx.company.id, { aiRequests: 1 });
    await createNotification({
      companyId: ctx.company.id,
      userId: ctx.user.id,
      title: `Email classified: ${classification.category.toUpperCase()}`,
      message: `${parsed.data.subject} (${classification.priority} priority)`,
      type: classification.priority === "urgent" ? "warning" : "info",
      linkUrl: "/dashboard/inbox",
    });

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "inbox.email_classified",
      resourceType: "email",
      resourceId: created.id,
      metadata: { category: classification.category, priority: classification.priority },
    });

    return NextResponse.json({ email: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
