import { isDatabaseConfigured } from "@/lib/db";
import { requirePageContext } from "@/lib/auth/session";
import { isOpenAIConfigured } from "@/lib/ai/openai";
import { isBlobConfigured } from "@/lib/storage/blob";
import { isTransactionalEmailConfigured } from "@/lib/email/provider";
import { SettingsClient } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await requirePageContext();

  return (
    <SettingsClient
      user={ctx.user}
      company={{
        id: ctx.company.id,
        name: ctx.company.name,
        industry: ctx.company.industry,
        supportEmail: ctx.company.supportEmail,
        knowledgeBaseNotes: ctx.company.knowledgeBaseNotes,
        retentionDays: ctx.company.retentionDays,
      }}
      role={ctx.role}
      integrations={{
        database: isDatabaseConfigured(),
        openai: isOpenAIConfigured(),
        blobStorage: isBlobConfigured(),
        transactionalEmail: isTransactionalEmailConfigured(),
      }}
    />
  );
}
