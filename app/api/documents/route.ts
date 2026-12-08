import { NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireApiContext, getCompanyUsageSummary } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { uploadCompanyDocument, validateUploadedFile } from "@/lib/storage/blob";
import { processDocumentPipeline } from "@/lib/documents/processor";
import { isOpenAIConfigured } from "@/lib/ai/openai";
import { incrementUsage } from "@/lib/billing/plans";
import { recordAuditLog } from "@/lib/security/audit";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { enqueueBackgroundJob } from "@/lib/workflows/engine";

export async function GET(request: Request) {
  try {
    const ctx = await requireApiContext("documents:read");
    const db = getDb();
    const url = new URL(request.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    const docType = url.searchParams.get("type")?.trim() ?? "";
    const status = url.searchParams.get("status")?.trim() ?? "";

    const conditions = [eq(schema.documents.companyId, ctx.company.id)];
    if (docType && docType !== "all") {
      conditions.push(
        eq(
          schema.documents.documentType,
          docType as "invoice" | "receipt" | "contract" | "report" | "policy" | "other"
        )
      );
    }
    if (status && status !== "all") {
      conditions.push(
        eq(
          schema.documents.status,
          status as
            | "uploaded"
            | "processing"
            | "processed"
            | "needs_review"
            | "approved"
            | "rejected"
            | "failed"
        )
      );
    }
    if (q) {
      conditions.push(
        or(
          ilike(schema.documents.fileName, `%${q}%`),
          ilike(schema.documents.aiSummary, `%${q}%`)
        )!
      );
    }

    const docs = await db.query.documents.findMany({
      where: and(...conditions),
      orderBy: [desc(schema.documents.createdAt)],
      limit: 100,
    });

    const invoices = await db.query.invoices.findMany({
      where: eq(schema.invoices.companyId, ctx.company.id),
      orderBy: [desc(schema.invoices.createdAt)],
    });

    const lineItems = await db.query.invoiceLineItems.findMany({
      where: eq(schema.invoiceLineItems.companyId, ctx.company.id),
    });

    const invoiceByDocId = new Map(
      invoices.map((inv) => [
        inv.documentId,
        {
          ...inv,
          lineItems: lineItems.filter((li) => li.invoiceId === inv.id),
        },
      ])
    );

    return NextResponse.json({
      documents: docs.map((d) => ({
        ...d,
        invoice: invoiceByDocId.get(d.id) ?? null,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireApiContext("documents:upload");
    const limit = checkRateLimit(`upload:${ctx.company.id}`, 20, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Upload rate limit exceeded. Please wait a minute." },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const mode = String(formData.get("mode") ?? "sync");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    validateUploadedFile({
      name: file.name,
      type: file.type,
      size: file.size,
    });

    const usageSummary = await getCompanyUsageSummary(ctx.company.id);
    if (
      usageSummary.subscription &&
      usageSummary.usage.documentsProcessed >= usageSummary.subscription.monthlyDocumentLimit
    ) {
      return NextResponse.json(
        {
          error: `Monthly document limit (${usageSummary.subscription.monthlyDocumentLimit}) reached for your current plan.`,
        },
        { status: 402 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const blob = await uploadCompanyDocument({
      companyId: ctx.company.id,
      fileName: file.name,
      mimeType: file.type,
      buffer,
    });

    const db = getDb();
    const retentionExpiresAt = new Date(
      Date.now() + ctx.company.retentionDays * 24 * 60 * 60 * 1000
    );

    const [createdDoc] = await db
      .insert(schema.documents)
      .values({
        companyId: ctx.company.id,
        uploadedByUserId: ctx.user.id,
        fileName: file.name,
        mimeType: file.type,
        fileSizeBytes: file.size,
        blobUrl: blob.url,
        blobPathname: blob.pathname,
        documentType: "other",
        status: "uploaded",
        retentionExpiresAt,
      })
      .returning();

    await incrementUsage(ctx.company.id, {
      storageUsedBytes: file.size,
    });

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: "document.uploaded",
      resourceType: "document",
      resourceId: createdDoc.id,
      metadata: { fileName: file.name, mimeType: file.type, sizeBytes: file.size },
    });

    if (mode === "queue" || !isOpenAIConfigured()) {
      await enqueueBackgroundJob({
        companyId: ctx.company.id,
        jobType: "document_process",
        payload: { documentId: createdDoc.id, actorUserId: ctx.user.id },
      });

      return NextResponse.json(
        {
          document: createdDoc,
          queued: true,
          message: isOpenAIConfigured()
            ? "Document stored in Vercel Blob and queued for AI processing."
            : "Document stored in Vercel Blob. Configure OPENAI_API_KEY to run AI extraction.",
        },
        { status: 201 }
      );
    }

    const analysis = await processDocumentPipeline({
      companyId: ctx.company.id,
      documentId: createdDoc.id,
      actorUserId: ctx.user.id,
    });

    const refreshed = await db.query.documents.findFirst({
      where: and(
        eq(schema.documents.id, createdDoc.id),
        eq(schema.documents.companyId, ctx.company.id)
      ),
    });

    const invoice = await db.query.invoices.findFirst({
      where: and(
        eq(schema.invoices.documentId, createdDoc.id),
        eq(schema.invoices.companyId, ctx.company.id)
      ),
    });

    return NextResponse.json(
      {
        document: refreshed,
        invoice: invoice ?? null,
        analysis,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
