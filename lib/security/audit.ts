import { getDb, schema } from "@/lib/db";

export interface AuditLogInput {
  companyId: string;
  actorUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

/**
 * Persists an immutable audit trail event without logging secrets or raw document contents.
 */
export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    const db = getDb();
    await db.insert(schema.auditLogs).values({
      companyId: input.companyId,
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      metadata: input.metadata ?? {},
      ipAddress: input.ipAddress ?? null,
    });
  } catch (err) {
    console.error("Failed to record audit log:", err instanceof Error ? err.message : "unknown");
  }
}

export interface NotificationInput {
  companyId: string;
  userId?: string | null;
  title: string;
  message: string;
  type?: "info" | "success" | "warning" | "error";
  linkUrl?: string | null;
}

export async function createNotification(input: NotificationInput): Promise<void> {
  try {
    const db = getDb();
    await db.insert(schema.notifications).values({
      companyId: input.companyId,
      userId: input.userId ?? null,
      title: input.title,
      message: input.message,
      type: input.type ?? "info",
      linkUrl: input.linkUrl ?? null,
    });
  } catch (err) {
    console.error("Failed to create notification:", err instanceof Error ? err.message : "unknown");
  }
}
