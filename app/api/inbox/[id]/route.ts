import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { requireApiContext } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http/errors";
import { emailReviewSchema } from "@/lib/validation/schemas";
import { isTransactionalEmailConfigured, sendTransactionalEmail } from "@/lib/email/provider";
import { recordAuditLog } from "@/lib/security/audit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireApiContext("inbox:approve_reply");
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = emailReviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid review payload." },
        { status: 400 }
      );
    }

    const db = getDb();
    const email = await db.query.emails.findFirst({
      where: and(
        eq(schema.emails.id, id),
        eq(schema.emails.companyId, ctx.company.id)
      ),
    });

    if (!email) {
      return NextResponse.json({ error: "Email not found." }, { status: 404 });
    }

    const cls = await db.query.emailClassifications.findFirst({
      where: and(
        eq(schema.emailClassifications.emailId, email.id),
        eq(schema.emailClassifications.companyId, ctx.company.id)
      ),
    });

    if (!cls) {
      return NextResponse.json({ error: "Email classification not found." }, { status: 404 });
    }

    const replyBody = parsed.data.approvedReplyText?.trim() || cls.suggestedReply;
    let finalStatus: "draft_ready" | "approved" | "sent" | "rejected" = parsed.data.replyStatus;
    let deliveryMessage = "Reply decision saved.";

    if (parsed.data.replyStatus === "approved") {
      if (email.isDemo) {
        deliveryMessage =
          "Reply approved for demonstration message. Demo messages are never dispatched externally.";
      } else if (isTransactionalEmailConfigured() && ctx.company.emailProviderConfigured) {
        await sendTransactionalEmail({
          to: email.senderEmail,
          subject: `Re: ${email.subject}`,
          text: replyBody,
          html: `<p>${replyBody.replace(/\n/g, "<br/>")}</p>`,
        });
        finalStatus = "sent";
        deliveryMessage = "Reply approved and dispatched via configured email provider.";
      } else {
        deliveryMessage =
          "Reply approved and saved. No external email provider is connected yet, so the message was NOT sent externally.";
      }
    }

    await db
      .update(schema.emailClassifications)
      .set({
        replyStatus: finalStatus,
        approvedReplyText: replyBody,
        reviewedByUserId: ctx.user.id,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.emailClassifications.id, cls.id));

    await recordAuditLog({
      companyId: ctx.company.id,
      actorUserId: ctx.user.id,
      action: `inbox.reply_${finalStatus}`,
      resourceType: "email",
      resourceId: email.id,
    });

    return NextResponse.json({
      ok: true,
      replyStatus: finalStatus,
      message: deliveryMessage,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
