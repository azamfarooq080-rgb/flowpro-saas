import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { invoiceUpdateSchema } from "@/lib/validation/schemas";
import { recordAuditLog } from "@/lib/security/audit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireApiContext("invoices:edit");
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = invoiceUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid invoice fields." },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = await db.query.invoices.findFirst({
      where: and(
        eq(schema.invoices.id, id),
        eq(schema.invoices.companyId, ctx.company.id)
      ),
    });

    if (!existing) {
      return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    }

    const data = parsed.data;

    await db.transaction(async (tx) => {
      await tx
        .update(schema.invoices)
        .set({
          invoiceNumber: data.invoiceNumber ?? existing.invoiceNumber,
          vendorName: data.vendorName ?? existing.vendorName,
          customerName: data.customerName ?? existing.customerName,
          invoiceDate: data.invoiceDate ?? existing.invoiceDate,
          dueDate: data.dueDate ?? existing.dueDate,
          subtotal:
            data.subtotal !== undefined
              ? data.subtotal !== null
                ? data.subtotal.toFixed(2)
                : null
              : existing.subtotal,
          tax:
            data.tax !== undefined
              ? data.tax !== null
                ? data.tax.toFixed(2)
                : null
              : existing.tax,
          totalAmount:
            data.totalAmount !== undefined
              ? data.totalAmount !== null
                ? data.totalAmount.toFixed(2)
                : null
              : existing.totalAmount,
          currency: data.currency ?? existing.currency,
          paymentStatus: data.paymentStatus ?? existing.paymentStatus,
          reviewStatus: data.reviewStatus ?? existing.reviewStatus,
          verifiedByUserId:
            data.reviewStatus === "approved" ? ctx.user.id : existing.verifiedByUserId,
          verifiedAt: data.reviewStatus === "approved" ? new Date() : existing.verifiedAt,
          updatedAt: new Date(),
        })
        .where(eq(schema.invoices.id, existing.id));

      if (data.reviewStatus === "approved" || data.reviewStatus === "rejected") {
        await tx
          .update(schema.documents)
          .set({
            status: data.reviewStatus === "approved" ? "approved" : "rejected",
            reviewNotes: data.reviewNotes ?? undefined,
            reviewedByUserId: ctx.user.id,
            reviewedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(schema.documents.id, existing.documentId));
      }

      if (data.lineItems) {
        await tx
          .delete(schema.invoiceLineItems)
          .where(eq(schema.invoiceLineItems.invoiceId, existing.id));

        if (data.lineItems.length > 0) {
          await tx.insert(schema.invoiceLineItems).values(
            data.lineItems.map((item, idx) => ({
              invoiceId: existing.id,
              companyId: ctx.company.id,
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

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: `invoice.${data.reviewStatus ?? "updated"}`,
      resourceType: "invoice",
      resourceId: existing.id,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
