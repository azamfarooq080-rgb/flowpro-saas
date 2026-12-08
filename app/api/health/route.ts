import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db";
import { isOpenAIConfigured } from "@/lib/ai/openai";
import { isBlobConfigured } from "@/lib/storage/blob";
import { isTransactionalEmailConfigured } from "@/lib/email/provider";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "FlowPro",
    integrations: {
      database: isDatabaseConfigured(),
      openai: isOpenAIConfigured(),
      blobStorage: isBlobConfigured(),
      transactionalEmail: isTransactionalEmailConfigured(),
      betterAuthSecret: Boolean(process.env.BETTER_AUTH_SECRET),
    },
    timestamp: new Date().toISOString(),
  });
}
