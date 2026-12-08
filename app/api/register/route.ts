import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuth } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import { provisionCompanyForUser } from "@/lib/company/bootstrap";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const registerSchema = z.object({
  name: z.string().min(2, "Full name is required").max(120),
  companyName: z.string().min(2, "Company name is required").max(160),
  industry: z.string().max(120).optional(),
  email: z.string().email("Valid email address is required").max(255),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Neon PostgreSQL is not configured. Set DATABASE_URL before registering accounts.",
      },
      { status: 503 }
    );
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again shortly." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid registration input." },
      { status: 400 }
    );
  }

  const { name, companyName, industry, email, password } = parsed.data;

  try {
    const authRes = await getAuth().api.signUpEmail({
      body: { name, email, password },
      asResponse: true,
    });

    if (!authRes.ok) {
      const errData = await authRes.json().catch(() => ({}));
      return NextResponse.json(
        { error: errData.message || "Unable to create user account." },
        { status: authRes.status }
      );
    }

    const authJson = await authRes.json();
    const userId = authJson?.user?.id;
    if (!userId) {
      return NextResponse.json(
        { error: "User created without ID." },
        { status: 500 }
      );
    }

    const provisioned = await provisionCompanyForUser({
      userId,
      companyName,
      industry,
    });

    const response = NextResponse.json(
      {
        user: authJson.user,
        company: provisioned.company,
        role: provisioned.membership?.role ?? "owner",
      },
      { status: 201 }
    );

    const setCookie = authRes.headers.get("set-cookie");
    if (setCookie) {
      response.headers.set("set-cookie", setCookie);
    }

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed." },
      { status: 500 }
    );
  }
}
