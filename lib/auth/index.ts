import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb, schema } from "@/lib/db";
import { sendTransactionalEmail } from "@/lib/email/provider";

function createBetterAuthInstance() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "BETTER_AUTH_SECRET is required in production (at least 32 characters recommended)."
      );
    }
  }

  return betterAuth({
    secret: secret || "dev-only-insecure-secret-change-in-env-local",
    baseURL: process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      async sendResetPassword({ user, url }) {
        await sendTransactionalEmail({
          to: user.email,
          subject: "Reset your FlowPro password",
          text: `Hello ${user.name},\n\nReset your FlowPro password using this link:\n${url}\n\nIf you did not request this, ignore this email.`,
          html: `<p>Hello ${user.name},</p><p>Reset your FlowPro password by clicking <a href="${url}">this secure link</a>.</p><p>If you did not request this, you can safely ignore this message.</p>`,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      async sendVerificationEmail({ user, url }) {
        await sendTransactionalEmail({
          to: user.email,
          subject: "Verify your FlowPro email address",
          text: `Welcome to FlowPro, ${user.name}!\n\nVerify your email address here:\n${url}`,
          html: `<p>Welcome to FlowPro, ${user.name}!</p><p>Verify your email address by clicking <a href="${url}">Verify Email</a>.</p>`,
        });
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24,
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5,
      },
    },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production",
      database: {
        generateId: "uuid",
      },
    },
    plugins: [nextCookies()],
  });
}

type BetterAuthInstance = ReturnType<typeof createBetterAuthInstance>;
let cachedAuth: BetterAuthInstance | null = null;

export function getAuth(): BetterAuthInstance {
  if (!cachedAuth) {
    cachedAuth = createBetterAuthInstance();
  }
  return cachedAuth;
}
