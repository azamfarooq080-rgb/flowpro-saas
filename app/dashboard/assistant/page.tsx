import { asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requirePageContext } from "@/lib/auth/session";
import { isOpenAIConfigured } from "@/lib/ai/openai";
import { AssistantClient, type ConversationItem } from "@/components/assistant/assistant-client";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const ctx = await requirePageContext();
  const db = getDb();

  const [convs, msgs] = await Promise.all([
    db.query.conversations.findMany({
      where: eq(schema.conversations.companyId, ctx.company.id),
      orderBy: [desc(schema.conversations.updatedAt)],
      limit: 30,
    }),
    db.query.messages.findMany({
      where: eq(schema.messages.companyId, ctx.company.id),
      orderBy: [asc(schema.messages.createdAt)],
      limit: 300,
    }),
  ]);

  const serialized: ConversationItem[] = convs.map((c) => ({
    id: c.id,
    title: c.title,
    questionCategory: c.questionCategory,
    needsHumanHandoff: c.needsHumanHandoff,
    handoffReason: c.handoffReason,
    updatedAt: c.updatedAt.toISOString(),
    messages: msgs
      .filter((m) => m.conversationId === c.id)
      .map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        questionCategory: m.questionCategory,
        citedDocumentIds: m.citedDocumentIds,
        confidence: m.confidence,
        requiresHumanHandoff: m.requiresHumanHandoff,
        createdAt: m.createdAt.toISOString(),
      })),
  }));

  return (
    <AssistantClient
      initialConversations={serialized}
      companyName={ctx.company.name}
      role={ctx.role}
      openaiConfigured={isOpenAIConfigured()}
    />
  );
}
