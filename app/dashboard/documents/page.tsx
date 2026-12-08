import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requirePageContext } from "@/lib/auth/session";
import { isOpenAIConfigured } from "@/lib/ai/openai";
import { isBlobConfigured } from "@/lib/storage/blob";
import { DocumentsClient, type DocumentItem } from "@/components/documents/documents-client";

export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const ctx = await requirePageContext();
  const db = getDb();

  const [docs, invoices, lineItems] = await Promise.all([
    db.query.documents.findMany({
      where: eq(schema.documents.companyId, ctx.company.id),
      orderBy: [desc(schema.documents.createdAt)],
      limit: 100,
    }),
    db.query.invoices.findMany({
      where: eq(schema.invoices.companyId, ctx.company.id),
    }),
    db.query.invoiceLineItems.findMany({
      where: eq(schema.invoiceLineItems.companyId, ctx.company.id),
    }),
  ]);

  const invoiceMap = new Map(
    invoices.map((inv) => [
      inv.documentId,
      {
        id: inv.id,
        documentId: inv.documentId,
        invoiceNumber: inv.invoiceNumber,
        vendorName: inv.vendorName,
        customerName: inv.customerName,
        invoiceDate: inv.invoiceDate,
        dueDate: inv.dueDate,
        subtotal: inv.subtotal,
        tax: inv.tax,
        totalAmount: inv.totalAmount,
        currency: inv.currency,
        paymentStatus: inv.paymentStatus,
        reviewStatus: inv.reviewStatus,
        aiConfidence: inv.aiConfidence,
        lineItems: lineItems
          .filter((li) => li.invoiceId === inv.id)
          .map((li) => ({
            id: li.id,
            description: li.description,
            quantity: li.quantity,
            unitPrice: li.unitPrice,
            lineTotal: li.lineTotal,
          })),
      },
    ])
  );

  const serialized: DocumentItem[] = docs.map((d) => ({
    id: d.id,
    fileName: d.fileName,
    mimeType: d.mimeType,
    fileSizeBytes: d.fileSizeBytes,
    documentType: d.documentType,
    status: d.status,
    aiSummary: d.aiSummary,
    extractedTextSnippet: d.extractedTextSnippet,
    reviewNotes: d.reviewNotes,
    createdAt: d.createdAt.toISOString(),
    invoice: invoiceMap.get(d.id) ?? null,
  }));

  return (
    <DocumentsClient
      initialDocuments={serialized}
      role={ctx.role}
      integrations={{
        openai: isOpenAIConfigured(),
        blob: isBlobConfigured(),
      }}
    />
  );
}
