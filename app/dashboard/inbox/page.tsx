import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requirePageContext } from "@/lib/auth/session";
import { isOpenAIConfigured } from "@/lib/ai/openai";
import { isTransactionalEmailConfigured } from "@/lib/email/provider";
import { InboxClient, type EmailItem } from "@/components/inbox/inbox-client";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const ctx = await requirePageContext();
  const db = getDb();

  const [emailRows, classifications] = await Promise.all([
    db.query.emails.findMany({
      where: eq(schema.emails.companyId, ctx.company.id),
      orderBy: [desc(schema.emails.receivedAt)],
      limit: 100,
    }),
    db.query.emailClassifications.findMany({
      where: eq(schema.emailClassifications.companyId, ctx.company.id),
    }),
  ]);

  const classMap = new Map(classifications.map((c) => [c.emailId, c]));

  const serialized: EmailItem[] = emailRows.map((em) => {
    const cls = classMap.get(em.id);
    return {
      id: em.id,
      subject: em.subject,
      senderName: em.senderName,
      senderEmail: em.senderEmail,
      body: em.body,
      isDemo: em.isDemo,
      providerSource: em.providerSource,
      receivedAt: em.receivedAt.toISOString(),
      classification: cls
        ? {
            id: cls.id,
            category: cls.category,
            priority: cls.priority,
            summary: cls.summary,
            suggestedReply: cls.suggestedReply,
            assignedDepartment: cls.assignedDepartment,
            replyStatus: cls.replyStatus,
            approvedReplyText: cls.approvedReplyText,
          }
        : null,
    };
  });

  return (
    <InboxClient
      initialEmails={serialized}
      role={ctx.role}
      providerConfigured={
        ctx.company.emailProviderConfigured && isTransactionalEmailConfigured()
      }
      openaiConfigured={isOpenAIConfigured()}
    />
  );
}
