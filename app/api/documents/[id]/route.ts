import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { deleteCompanyBlob, isBlobConfigured } from "@/lib/storage/blob";
import { processDocumentPipeline } from "@/lib/documents/processor";
import { incrementUsage } from "@/lib/billing/plans";
import { recordAuditLog } from "@/lib/security/audit";

const patchDocSchema = z.object({
  action: z.enum(["approve", "reject", "reprocess"]),
  reviewNotes: z.string().max(2000).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireApiContext("documents:read");
    const { id } = await context.params;
    const db = getDb();

    const doc = await db.query.documents.findFirst({
      where: and(
        eq(schema.documents.id, id),
        eq(schema.documents.companyId, ctx.company.id)
      ),
    });

    if (!doc) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    const invoice = await db.query.invoices.findFirst({
      where: and(
        eq(schema.invoices.documentId, doc.id),
        eq(schema.invoices.companyId, ctx.company.id)
      ),
    });

    const lineItems = invoice
      ? await db.query.invoiceLineItems.findMany({
          where: and(
            eq(schema.invoiceLineItems.invoiceId, invoice.id),
            eq(schema.invoiceLineItems.companyId, ctx.company.id)
          ),
        })
      : [];

    const aiResults = await db.query.aiResults.findMany({
      where: and(
        eq(schema.aiResults.documentId, doc.id),
        eq(schema.aiResults.companyId, ctx.company.id)
      ),
    });

    return NextResponse.json({
      document: doc,
      invoice: invoice ? { ...invoice, lineItems } : null,
      aiResults,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireApiContext("documents:review");
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = patchDocSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid action." },
        { status: 400 }
      );
    }

    const db = getDb();
    const doc = await db.query.documents.findFirst({
      where: and(
        eq(schema.documents.id, id),
        eq(schema.documents.companyId, ctx.company.id)
      ),
    });

    if (!doc) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    if (parsed.data.action === "reprocess") {
      const analysis = await processDocumentPipeline({
        companyId: ctx.company.id,
        documentId: doc.id,
        actorUserId: ctx.user.id,
      });
      return NextResponse.json({ ok: true, analysis });
    }

    const nextStatus = parsed.data.action === "approve" ? "approved" : "rejected";
    await db
      .update(schema.documents)
      .set({
        status: nextStatus,
        reviewNotes: parsed.data.reviewNotes ?? doc.reviewNotes,
        reviewedByUserId: ctx.user.id,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(schema.documents.id, doc.id), eq(schema.documents.companyId, ctx.company.id)));

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: `document.${nextStatus}`,
      resourceType: "document",
      resourceId: doc.id,
    });

    return NextResponse.json({ ok: true, status: nextStatus });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireApiContext("documents:delete");
    const { id } = await context.params;
    const db = getDb();

    const doc = await db.query.documents.findFirst({
      where: and(
        eq(schema.documents.id, id),
        eq(schema.documents.companyId, ctx.company.id)
      ),
    });

    if (!doc) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    if (isBlobConfigured() && doc.blobUrl) {
      await deleteCompanyBlob(doc.blobUrl).catch((err) => {
        console.warn("Blob deletion warning:", err instanceof Error ? err.message : "unknown");
      });
    }

    await db.transaction(async (tx) => {
      await tx
        .delete(schema.documents)
        .where(and(eq(schema.documents.id, doc.id), eq(schema.documents.companyId, ctx.company.id)));
    });

    await incrementUsage(ctx.company.id, {
      storageUsedBytes: -doc.fileSizeBytes,
    });

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "document.deleted",
      resourceType: "document",
      resourceId: doc.id,
      metadata: { fileName: doc.fileName },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
