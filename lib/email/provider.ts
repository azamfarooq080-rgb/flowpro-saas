/**
 * Modular email delivery / provider integration layer.
 * Uses Resend when RESEND_API_KEY is configured; otherwise reports
 * explicitly that no external email provider is connected (never pretends emails were sent).
 */

export interface EmailSendResult {
  sent: boolean;
  provider: "resend" | "none";
  message: string;
}

export function isTransactionalEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0);
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "FlowPro <no-reply@example.com>";

  if (!apiKey) {
    if (process.env.NODE_ENV === "development") {
      console.info(
        `[FlowPro Dev Email Notice] RESEND_API_KEY not configured. Email to ${params.to} with subject "${params.subject}" was not dispatched externally.`
      );
    }
    return {
      sent: false,
      provider: "none",
      message:
        "No external email provider configured (RESEND_API_KEY missing). Message was NOT sent externally.",
    };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Email provider error (${res.status}): ${errText.slice(0, 200)}`);
  }

  return {
    sent: true,
    provider: "resend",
    message: "Email dispatched via Resend.",
  };
}
