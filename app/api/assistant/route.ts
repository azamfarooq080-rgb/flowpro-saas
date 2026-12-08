import { NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { assistantChatSchema } from "@/lib/validation/schemas";
import { generateAssistantReplyWithOpenAI } from "@/lib/ai/openai";
import { incrementUsage } from "@/lib/billing/plans";
import { createNotification, recordAuditLog } from "@/lib/security/audit";

export async function GET() {
  try {
    const ctx = await requireApiContext("assistant:use");
    const db = getDb();

    const convs = await db.query.conversations.findMany({
      where: eq(schema.conversations.companyId, ctx.company.id),
      orderBy: [desc(schema.conversations.updatedAt)],
      limit: 30,
    });

    const msgs = await db.query.messages.findMany({
      where: eq(schema.messages.companyId, ctx.company.id),
      orderBy: [asc(schema.messages.createdAt)],
      limit: 300,
    });

    return NextResponse.json({
      conversations: convs.map((c) => ({
        ...c,
        messages: msgs.filter((m) => m.conversationId === c.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireApiContext("assistant:use");
    const body = await request.json().catch(() => ({}));
    const parsed = assistantChatSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid message." },
        { status: 400 }
      );
    }

    const db = getDb();
    let conversationId = parsed.data.conversationId;

    if (conversationId) {
      const existing = await db.query.conversations.findFirst({
        where: and(
          eq(schema.conversations.id, conversationId),
          eq(schema.conversations.companyId, ctx.company.id)
        ),
      });
      if (!existing) {
        return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
      }
    } else {
      const [created] = await db
        .insert(schema.conversations)
        .values({
          companyId: ctx.company.id,
          userId: ctx.user.id,
          title: parsed.data.message.slice(0, 72),
        })
        .returning();
      conversationId = created.id;
    }

    const historyRows = await db.query.messages.findMany({
      where: and(
        eq(schema.messages.conversationId, conversationId),
        eq(schema.messages.companyId, ctx.company.id)
      ),
      orderBy: [asc(schema.messages.createdAt)],
    });

    const companyDocs = await db.query.documents.findMany({
      where: eq(schema.documents.companyId, ctx.company.id),
      orderBy: [desc(schema.documents.createdAt)],
      limit: 12,
    });

    const { data: reply, meta } = await generateAssistantReplyWithOpenAI({
      companyName: ctx.company.name,
      knowledgeBaseNotes: ctx.company.knowledgeBaseNotes,
      companyDocumentsContext: companyDocs.map((d) => ({
        id: d.id,
        fileName: d.fileName,
        documentType: d.documentType,
        summary: d.aiSummary,
        snippet: d.extractedTextSnippet,
      })),
      history: historyRows
        .filter((h) => h.role === "user" || h.role === "assistant")
        .map((h) => ({
          role: h.role as "user" | "assistant",
          content: h.content,
        })),
      userMessage: parsed.data.message,
    });

    const validCitedDocIds = reply.citedDocumentIds.filter((id) =>
      companyDocs.some((d) => d.id === id)
    );

    const saved = await db.transaction(async (tx) => {
      const [userMsg] = await tx
        .insert(schema.messages)
        .values({
          conversationId: conversationId!,
          companyId: ctx.company.id,
          role: "user",
          content: parsed.data.message,
        })
        .returning();

      const [assistantMsg] = await tx
        .insert(schema.messages)
        .values({
          conversationId: conversationId!,
          companyId: ctx.company.id,
          role: "assistant",
          content: reply.answer,
          questionCategory: reply.questionCategory,
          citedDocumentIds: validCitedDocIds,
          confidence: reply.confidence.toFixed(4),
          requiresHumanHandoff: reply.requiresHumanHandoff,
        })
        .returning();

      await tx
        .update(schema.conversations)
        .set({
          questionCategory: reply.questionCategory,
          needsHumanHandoff: reply.requiresHumanHandoff,
          handoffReason: reply.handoffReason ?? null,
          updatedAt: new Date(),
        })
        .where(eq(schema.conversations.id, conversationId!));

      await tx.insert(schema.aiResults).values({
        companyId: ctx.company.id,
        taskType: "assistant_response",
        model: meta.model,
        structuredOutput: reply as unknown as Record<string, unknown>,
        confidenceScore: reply.confidence.toFixed(4),
        promptTokens: meta.promptTokens,
        completionTokens: meta.completionTokens,
      });

      return { userMsg, assistantMsg };
    });

    await incrementUsage(ctx.company.id, { aiRequests: 1 });

    if (reply.requiresHumanHandoff) {
      await createNotification({
        companyId: ctx.company.id,
        title: "AI Assistant requested human handoff",
        message: reply.handoffReason || "Uncertain customer question requires review.",
        type: "warning",
        linkUrl: "/dashboard/assistant",
      });
    }

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "assistant.message_answered",
      resourceType: "conversation",
      resourceId: conversationId,
      metadata: {
        questionCategory: reply.questionCategory,
        requiresHumanHandoff: reply.requiresHumanHandoff,
      },
    });

    return NextResponse.json({
      conversationId,
      userMessage: saved.userMsg,
      assistantMessage: saved.assistantMsg,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
