import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  numeric,
  timestamp,
  jsonb,
  pgEnum,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ============================================================================
// Enums
// ============================================================================

export const companyRoleEnum = pgEnum("company_role", [
  "owner",
  "admin",
  "manager",
  "employee",
]);

export const documentTypeEnum = pgEnum("document_type", [
  "invoice",
  "receipt",
  "contract",
  "report",
  "policy",
  "other",
]);

export const documentStatusEnum = pgEnum("document_status", [
  "uploaded",
  "processing",
  "processed",
  "needs_review",
  "approved",
  "rejected",
  "failed",
]);

export const invoiceReviewStatusEnum = pgEnum("invoice_review_status", [
  "pending_review",
  "approved",
  "rejected",
]);

export const invoicePaymentStatusEnum = pgEnum("invoice_payment_status", [
  "unknown",
  "unpaid",
  "partially_paid",
  "paid",
  "overdue",
]);

export const emailCategoryEnum = pgEnum("email_category", [
  "support",
  "sales",
  "billing",
  "complaints",
  "general_inquiries",
  "other",
]);

export const emailPriorityEnum = pgEnum("email_priority", [
  "low",
  "medium",
  "high",
  "urgent",
]);

export const emailReplyStatusEnum = pgEnum("email_reply_status", [
  "none",
  "draft_ready",
  "approved",
  "sent",
  "rejected",
]);

export const workflowStatusEnum = pgEnum("workflow_status", [
  "draft",
  "active",
  "paused",
  "archived",
]);

export const workflowRunStatusEnum = pgEnum("workflow_run_status", [
  "queued",
  "running",
  "awaiting_approval",
  "completed",
  "failed",
  "cancelled",
]);

export const jobStatusEnum = pgEnum("job_status", [
  "pending",
  "running",
  "completed",
  "failed",
]);

export const subscriptionPlanEnum = pgEnum("subscription_plan", [
  "free",
  "starter",
  "professional",
  "enterprise",
]);

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "active",
  "trialing",
  "pending_upgrade",
  "past_due",
  "cancelled",
]);

// ============================================================================
// 1-4. Better Auth Core Tables (UUID PKs, mapped in lib/auth/index.ts)
// ============================================================================

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_unique_idx").on(t.email)]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [
    uniqueIndex("sessions_token_unique_idx").on(t.token),
    index("sessions_user_id_idx").on(t.userId),
  ]
);

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("accounts_user_id_idx").on(t.userId)]
);

export const verifications = pgTable(
  "verifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)]
);

// ============================================================================
// 5-6. Companies & Company Members (Multi-Tenant Isolation + RBAC)
// ============================================================================

export const companies = pgTable(
  "companies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    industry: text("industry").default("Professional Services"),
    supportEmail: text("support_email"),
    knowledgeBaseNotes: text("knowledge_base_notes"),
    retentionDays: integer("retention_days").notNull().default(365),
    emailProviderConfigured: boolean("email_provider_configured").notNull().default(false),
    emailProviderType: text("email_provider_type").default("none"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("companies_slug_unique_idx").on(t.slug)]
);

export const companyMembers = pgTable(
  "company_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: companyRoleEnum("role").notNull().default("employee"),
    title: text("title"),
    invitedByUserId: uuid("invited_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("company_members_company_user_unique_idx").on(t.companyId, t.userId),
    index("company_members_user_id_idx").on(t.userId),
  ]
);

// ============================================================================
// 7-9. Workflows, Steps, Runs
// ============================================================================

export const workflows = pgTable(
  "workflows",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    description: text("description"),
    triggerType: text("trigger_type").notNull().default("manual"), // document_upload | email_received | manual | schedule
    status: workflowStatusEnum("status").notNull().default("draft"),
    isActive: boolean("is_active").notNull().default(false),
    totalRuns: integer("total_runs").notNull().default(0),
    successfulRuns: integer("successful_runs").notNull().default(0),
    failedRuns: integer("failed_runs").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("workflows_company_id_idx").on(t.companyId)]
);

export const workflowSteps = pgTable(
  "workflow_steps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workflowId: uuid("workflow_id")
      .notNull()
      .references(() => workflows.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    stepOrder: integer("step_order").notNull(),
    name: text("name").notNull(),
    stepType: text("step_type").notNull(), // trigger | ai_extract | ai_classify | validate | approval | save_record | notify
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("workflow_steps_workflow_id_idx").on(t.workflowId),
    index("workflow_steps_company_id_idx").on(t.companyId),
  ]
);

export const workflowRuns = pgTable(
  "workflow_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workflowId: uuid("workflow_id")
      .notNull()
      .references(() => workflows.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    triggeredByUserId: uuid("triggered_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    status: workflowRunStatusEnum("status").notNull().default("queued"),
    currentStepOrder: integer("current_step_order").notNull().default(1),
    inputPayload: jsonb("input_payload").$type<Record<string, unknown>>().default({}),
    stepLogs: jsonb("step_logs")
      .$type<
        Array<{
          stepOrder: number;
          name: string;
          status: string;
          message: string;
          timestamp: string;
        }>
      >()
      .notNull()
      .default([]),
    errorMessage: text("error_message"),
    retryCount: integer("retry_count").notNull().default(0),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("workflow_runs_company_id_idx").on(t.companyId),
    index("workflow_runs_workflow_id_idx").on(t.workflowId),
    index("workflow_runs_status_idx").on(t.status),
  ]
);

// ============================================================================
// 10-12. Documents, Invoices, Invoice Line Items
// ============================================================================

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    uploadedByUserId: uuid("uploaded_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSizeBytes: integer("file_size_bytes").notNull(),
    blobUrl: text("blob_url").notNull(),
    blobPathname: text("blob_pathname").notNull(),
    documentType: documentTypeEnum("document_type").notNull().default("other"),
    status: documentStatusEnum("status").notNull().default("uploaded"),
    extractedTextSnippet: text("extracted_text_snippet"),
    aiSummary: text("ai_summary"),
    reviewNotes: text("review_notes"),
    reviewedByUserId: uuid("reviewed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    retentionExpiresAt: timestamp("retention_expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("documents_company_id_idx").on(t.companyId),
    index("documents_status_idx").on(t.status),
    index("documents_type_idx").on(t.documentType),
  ]
);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    invoiceNumber: text("invoice_number"),
    vendorName: text("vendor_name"),
    customerName: text("customer_name"),
    invoiceDate: text("invoice_date"),
    dueDate: text("due_date"),
    subtotal: numeric("subtotal", { precision: 14, scale: 2 }),
    tax: numeric("tax", { precision: 14, scale: 2 }),
    totalAmount: numeric("total_amount", { precision: 14, scale: 2 }),
    currency: text("currency").default("USD"),
    paymentStatus: invoicePaymentStatusEnum("payment_status").notNull().default("unknown"),
    reviewStatus: invoiceReviewStatusEnum("review_status").notNull().default("pending_review"),
    aiConfidence: numeric("ai_confidence", { precision: 5, scale: 4 }),
    verifiedByUserId: uuid("verified_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("invoices_company_id_idx").on(t.companyId),
    uniqueIndex("invoices_document_id_unique_idx").on(t.documentId),
  ]
);

export const invoiceLineItems = pgTable(
  "invoice_line_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 4 }).default("1"),
    unitPrice: numeric("unit_price", { precision: 14, scale: 2 }),
    lineTotal: numeric("line_total", { precision: 14, scale: 2 }),
    lineOrder: integer("line_order").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("invoice_line_items_invoice_id_idx").on(t.invoiceId),
    index("invoice_line_items_company_id_idx").on(t.companyId),
  ]
);

// ============================================================================
// 13-14. Emails & Email Classifications
// ============================================================================

export const emails = pgTable(
  "emails",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    senderName: text("sender_name"),
    senderEmail: text("sender_email").notNull(),
    recipientEmail: text("recipient_email"),
    body: text("body").notNull(),
    isDemo: boolean("is_demo").notNull().default(false),
    providerSource: text("provider_source").notNull().default("manual_ingest"), // manual_ingest | demo_sample | webhook | imap
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("emails_company_id_idx").on(t.companyId),
    index("emails_received_at_idx").on(t.receivedAt),
  ]
);

export const emailClassifications = pgTable(
  "email_classifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    emailId: uuid("email_id")
      .notNull()
      .references(() => emails.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    category: emailCategoryEnum("category").notNull().default("other"),
    priority: emailPriorityEnum("priority").notNull().default("medium"),
    summary: text("summary").notNull(),
    suggestedReply: text("suggested_reply").notNull(),
    assignedDepartment: text("assigned_department"),
    replyStatus: emailReplyStatusEnum("reply_status").notNull().default("draft_ready"),
    approvedReplyText: text("approved_reply_text"),
    reviewedByUserId: uuid("reviewed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("email_classifications_email_id_unique_idx").on(t.emailId),
    index("email_classifications_company_id_idx").on(t.companyId),
    index("email_classifications_category_idx").on(t.category),
  ]
);

// ============================================================================
// 15-16. Conversations & Messages (AI Support Assistant)
// ============================================================================

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    title: text("title").notNull().default("New Support Conversation"),
    questionCategory: text("question_category").default("general"),
    needsHumanHandoff: boolean("needs_human_handoff").notNull().default(false),
    handoffReason: text("handoff_reason"),
    handoffResolvedAt: timestamp("handoff_resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("conversations_company_id_idx").on(t.companyId),
    index("conversations_user_id_idx").on(t.userId),
  ]
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // user | assistant | system
    content: text("content").notNull(),
    questionCategory: text("question_category"),
    citedDocumentIds: jsonb("cited_document_ids").$type<string[]>().default([]),
    confidence: numeric("confidence", { precision: 5, scale: 4 }),
    requiresHumanHandoff: boolean("requires_human_handoff").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("messages_conversation_id_idx").on(t.conversationId),
    index("messages_company_id_idx").on(t.companyId),
  ]
);

// ============================================================================
// 17. AI Results (Structured Audit Trail of All AI Extractions/Outputs)
// ============================================================================

export const aiResults = pgTable(
  "ai_results",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    documentId: uuid("document_id").references(() => documents.id, {
      onDelete: "cascade",
    }),
    workflowRunId: uuid("workflow_run_id").references(() => workflowRuns.id, {
      onDelete: "set null",
    }),
    taskType: text("task_type").notNull(), // document_extraction | invoice_extraction | email_classification | assistant_response
    model: text("model").notNull(),
    structuredOutput: jsonb("structured_output").$type<Record<string, unknown>>().notNull(),
    confidenceScore: numeric("confidence_score", { precision: 5, scale: 4 }),
    promptTokens: integer("prompt_tokens").default(0),
    completionTokens: integer("completion_tokens").default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ai_results_company_id_idx").on(t.companyId),
    index("ai_results_document_id_idx").on(t.documentId),
  ]
);

// ============================================================================
// 18. Notifications
// ============================================================================

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    message: text("message").notNull(),
    type: text("type").notNull().default("info"), // info | success | warning | error
    linkUrl: text("link_url"),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("notifications_company_id_idx").on(t.companyId),
    index("notifications_user_id_idx").on(t.userId),
  ]
);

// ============================================================================
// 19-20. Usage Records & Subscriptions
// ============================================================================

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    plan: subscriptionPlanEnum("plan").notNull().default("free"),
    status: subscriptionStatusEnum("status").notNull().default("active"),
    requestedPlan: subscriptionPlanEnum("requested_plan"),
    paymentProvider: text("payment_provider").default("none"), // none | stripe
    externalCustomerId: text("external_customer_id"),
    externalSubscriptionId: text("external_subscription_id"),
    monthlyDocumentLimit: integer("monthly_document_limit").notNull().default(25),
    monthlyAiRequestLimit: integer("monthly_ai_request_limit").notNull().default(100),
    monthlyWorkflowRunLimit: integer("monthly_workflow_run_limit").notNull().default(100),
    storageLimitMb: integer("storage_limit_mb").notNull().default(250),
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true })
      .notNull()
      .defaultNow(),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("subscriptions_company_id_unique_idx").on(t.companyId)]
);

export const usageRecords = pgTable(
  "usage_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    periodKey: text("period_key").notNull(), // YYYY-MM
    documentsProcessed: integer("documents_processed").notNull().default(0),
    aiRequests: integer("ai_requests").notNull().default(0),
    workflowExecutions: integer("workflow_executions").notNull().default(0),
    storageUsedBytes: integer("storage_used_bytes").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("usage_records_company_period_unique_idx").on(t.companyId, t.periodKey),
  ]
);

// ============================================================================
// 21-22. Audit Logs & Background Jobs
// ============================================================================

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_company_id_idx").on(t.companyId),
    index("audit_logs_created_at_idx").on(t.createdAt),
  ]
);

export const backgroundJobs = pgTable(
  "background_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    jobType: text("job_type").notNull(), // document_process | workflow_run | retention_cleanup
    status: jobStatusEnum("status").notNull().default("pending"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    lastError: text("last_error"),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("background_jobs_company_id_idx").on(t.companyId),
    index("background_jobs_status_scheduled_idx").on(t.status, t.scheduledFor),
  ]
);
