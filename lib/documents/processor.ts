import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { fetchPrivateBlobBuffer } from "@/lib/storage/blob";
import { extractDocumentContent } from "@/lib/documents/parser";
import { analyzeDocumentWithOpenAI } from "@/lib/ai/openai";
import { incrementUsage } from "@/lib/billing/plans";
import { createNotification, recordAuditLog } from "@/lib/security/audit";

export async function processDocumentPipeline(params: {
  companyId: string;
  documentId: string;
  actorUserId?: string | null;
}) {
  const db = getDb();

  const doc = await db.query.documents.findFirst({
    where: and(
      eq(schema.documents.id, params.documentId),
      eq(schema.documents.companyId, params.companyId)
    ),
  });

  if (!doc) {
    throw new Error("Document not found for company.");
  }

  await db
    .update(schema.documents)
    .set({ status: "processing", updatedAt: new Date() })
    .where(and(eq(schema.documents.id, doc.id), eq(schema.documents.companyId, params.companyId)));

  try {
    const buffer = await fetchPrivateBlobBuffer(doc.blobUrl);
    const parsed = await extractDocumentContent(buffer, doc.mimeType);

    const { data: analysis, meta } = await analyzeDocumentWithOpenAI({
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      extractedText: parsed.extractedText,
      imageBase64: parsed.imageBase64,
    });

    const snippet = (parsed.extractedText || analysis.summary).slice(0, 4000);
    const nextStatus = analysis.documentType === "invoice" ? "needs_review" : "processed";

    await db.transaction(async (tx) => {
      await tx
        .update(schema.documents)
        .set({
          documentType: analysis.documentType,
          status: nextStatus,
          extractedTextSnippet: snippet,
          aiSummary: analysis.summary,
          updatedAt: new Date(),
        })
        .where(eq(schema.documents.id, doc.id));

      await tx.insert(schema.aiResults).values({
        companyId: params.companyId,
        documentId: doc.id,
        taskType:
          analysis.documentType === "invoice" ? "invoice_extraction" : "document_extraction",
        model: meta.model,
        structuredOutput: analysis as unknown as Record<string, unknown>,
        confidenceScore: analysis.confidence.toFixed(4),
        promptTokens: meta.promptTokens,
        completionTokens: meta.completionTokens,
      });

      if (analysis.documentType === "invoice" && analysis.invoice) {
        const inv = analysis.invoice;
        const existingInvoice = await tx.query.invoices.findFirst({
          where: and(
            eq(schema.invoices.documentId, doc.id),
            eq(schema.invoices.companyId, params.companyId)
          ),
        });

        let invoiceId: string;
        const invoiceValues = {
          invoiceNumber: inv.invoiceNumber ?? null,
          vendorName: inv.vendorName ?? null,
          customerName: inv.customerName ?? null,
          invoiceDate: inv.invoiceDate ?? null,
          dueDate: inv.dueDate ?? null,
          subtotal: inv.subtotal != null ? inv.subtotal.toFixed(2) : null,
          tax: inv.tax != null ? inv.tax.toFixed(2) : null,
          totalAmount: inv.totalAmount != null ? inv.totalAmount.toFixed(2) : null,
          currency: inv.currency || "USD",
          paymentStatus: inv.paymentStatus ?? "unknown",
          // AI extraction never marks an invoice as verified/approved automatically
          reviewStatus: "pending_review" as const,
          aiConfidence: analysis.confidence.toFixed(4),
          updatedAt: new Date(),
        };

        if (existingInvoice) {
          await tx
            .update(schema.invoices)
            .set(invoiceValues)
            .where(eq(schema.invoices.id, existingInvoice.id));
          invoiceId = existingInvoice.id;
          await tx
            .delete(schema.invoiceLineItems)
            .where(eq(schema.invoiceLineItems.invoiceId, invoiceId));
        } else {
          const [inserted] = await tx
            .insert(schema.invoices)
            .values({
              companyId: params.companyId,
              documentId: doc.id,
              ...invoiceValues,
            })
            .returning();
          invoiceId = inserted.id;
        }

        if (inv.lineItems.length > 0) {
          await tx.insert(schema.invoiceLineItems).values(
            inv.lineItems.map((item, idx) => ({
              invoiceId,
              companyId: params.companyId,
              description: item.description,
              quantity: item.quantity.toFixed(4),
              unitPrice: item.unitPrice != null ? item.unitPrice.toFixed(2) : null,
              lineTotal: item.lineTotal != null ? item.lineTotal.toFixed(2) : null,
              lineOrder: idx + 1,
            }))
          );
        }
      }
    });

    await incrementUsage(params.companyId, {
      documentsProcessed: 1,
      aiRequests: 1,
    });

    await createNotification({
      companyId: params.companyId,
      userId: params.actorUserId ?? null,
      title:
        analysis.documentType === "invoice"
          ? `Invoice ready for review: ${doc.fileName}`
          : `Document processed: ${doc.fileName}`,
      message: analysis.summary,
      type: analysis.documentType === "invoice" ? "warning" : "success",
      linkUrl: "/dashboard/documents",
    });

    await recordAuditLog({
      companyId: params.companyId,
      actorUserId: params.actorUserId ?? null,
      action: "document.processed",
      resourceType: "document",
      resourceId: doc.id,
      metadata: {
        documentType: analysis.documentType,
        confidence: analysis.confidence,
        model: meta.model,
      },
    });

    return analysis;
  } catch (err) {
    await db
      .update(schema.documents)
      .set({
        status: "failed",
        reviewNotes: err instanceof Error ? err.message : "Processing failed",
        updatedAt: new Date(),
      })
      .where(eq(schema.documents.id, doc.id));

    await recordAuditLog({
      companyId: params.companyId,
      actorUserId: params.actorUserId ?? null,
      action: "document.processing_failed",
      resourceType: "document",
      resourceId: doc.id,
      metadata: { error: err instanceof Error ? err.message : "unknown" },
    });

    throw err;
  }
}
