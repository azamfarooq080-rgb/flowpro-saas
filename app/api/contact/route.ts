import { NextResponse } from "next/server";
import { contactInquirySchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { sendTransactionalEmail, isTransactionalEmailConfigured } from "@/lib/email/provider";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`contact:${ip}`, 5, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many contact requests. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = contactInquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid inquiry details." },
      { status: 400 }
    );
  }

  const { name, email, company, message } = parsed.data;

  if (isTransactionalEmailConfigured() && process.env.EMAIL_FROM) {
    try {
      await sendTransactionalEmail({
        to: process.env.EMAIL_FROM,
        subject: `[FlowPro Contact] Inquiry from ${name}${company ? ` (${company})` : ""}`,
        text: `Name: ${name}\nEmail: ${email}\nCompany: ${company ?? "N/A"}\n\n${message}`,
        html: `<p><strong>Name:</strong> ${name}</p><p><strong>Email:</strong> ${email}</p><p><strong>Company:</strong> ${company ?? "N/A"}</p><p>${message}</p>`,
      });
      return NextResponse.json({
        ok: true,
        delivered: true,
        message: "Thank you! Your inquiry has been sent to our team.",
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to send inquiry." },
        { status: 502 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    delivered: false,
    message:
      "Inquiry validated and recorded. Configure RESEND_API_KEY and EMAIL_FROM to forward marketing contact inquiries to your inbox.",
  });
}
