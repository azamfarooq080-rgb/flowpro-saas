import { z } from "zod";

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const invoiceLineItemSchema = z.object({
  description: z.string().min(1).max(500),
  quantity: z.number().finite().nonnegative().default(1),
  unitPrice: z.number().finite().nonnegative().nullable().optional(),
  lineTotal: z.number().finite().nonnegative().nullable().optional(),
});

export const invoiceExtractionSchema = z.object({
  invoiceNumber: z.string().max(120).nullable().optional(),
  vendorName: z.string().max(255).nullable().optional(),
  customerName: z.string().max(255).nullable().optional(),
  invoiceDate: z.string().max(64).nullable().optional(),
  dueDate: z.string().max(64).nullable().optional(),
  subtotal: z.number().finite().nonnegative().nullable().optional(),
  tax: z.number().finite().nonnegative().nullable().optional(),
  totalAmount: z.number().finite().nonnegative().nullable().optional(),
  currency: z.string().min(3).max(10).default("USD"),
  paymentStatus: z
    .enum(["unknown", "unpaid", "partially_paid", "paid", "overdue"])
    .default("unknown"),
  lineItems: z.array(invoiceLineItemSchema).max(100).default([]),
});

export const documentAiAnalysisSchema = z.object({
  documentType: z
    .enum(["invoice", "receipt", "contract", "report", "policy", "other"])
    .default("other"),
  summary: z.string().min(1).max(2000),
  confidence: z.number().min(0).max(1).default(0.75),
  keyFields: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).default({}),
  invoice: invoiceExtractionSchema.nullable().optional(),
});

export type DocumentAiAnalysis = z.infer<typeof documentAiAnalysisSchema>;

export const invoiceUpdateSchema = z.object({
  invoiceNumber: z.string().max(120).nullable().optional(),
  vendorName: z.string().max(255).nullable().optional(),
  customerName: z.string().max(255).nullable().optional(),
  invoiceDate: z.string().max(64).nullable().optional(),
  dueDate: z.string().max(64).nullable().optional(),
  subtotal: z.coerce.number().finite().nonnegative().nullable().optional(),
  tax: z.coerce.number().finite().nonnegative().nullable().optional(),
  totalAmount: z.coerce.number().finite().nonnegative().nullable().optional(),
  currency: z.string().min(3).max(10).default("USD"),
  paymentStatus: z.enum(["unknown", "unpaid", "partially_paid", "paid", "overdue"]).optional(),
  reviewStatus: z.enum(["pending_review", "approved", "rejected"]).optional(),
  reviewNotes: z.string().max(2000).optional(),
  lineItems: z
    .array(
      z.object({
        description: z.string().min(1).max(500),
        quantity: z.coerce.number().finite().nonnegative(),
        unitPrice: z.coerce.number().finite().nonnegative().nullable().optional(),
        lineTotal: z.coerce.number().finite().nonnegative().nullable().optional(),
      })
    )
    .max(100)
    .optional(),
});

export const emailIngestSchema = z.object({
  subject: z.string().min(1).max(300),
  senderName: z.string().max(160).optional(),
  senderEmail: z.string().email().max(255),
  recipientEmail: z.string().email().max(255).optional(),
  body: z.string().min(1).max(20000),
});

export const emailClassificationAiSchema = z.object({
  category: z.enum([
    "support",
    "sales",
    "billing",
    "complaints",
    "general_inquiries",
    "other",
  ]),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  summary: z.string().min(1).max(1000),
  assignedDepartment: z.string().min(1).max(120),
  suggestedReply: z.string().min(1).max(4000),
});

export const emailReviewSchema = z.object({
  replyStatus: z.enum(["approved", "rejected", "draft_ready"]),
  approvedReplyText: z.string().max(5000).optional(),
});

export const assistantChatSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().min(1).max(4000),
});

export const assistantAiOutputSchema = z.object({
  questionCategory: z.enum([
    "billing",
    "technical_support",
    "account",
    "policy",
    "document_inquiry",
    "sales",
    "other",
  ]),
  answer: z.string().min(1).max(6000),
  confidence: z.number().min(0).max(1),
  requiresHumanHandoff: z.boolean(),
  handoffReason: z.string().max(500).nullable().optional(),
  citedDocumentIds: z.array(z.string()).max(10).default([]),
});

export const workflowStepInputSchema = z.object({
  stepOrder: z.number().int().min(1).max(50),
  name: z.string().min(1).max(120),
  stepType: z.enum([
    "trigger",
    "ai_extract",
    "ai_classify",
    "validate",
    "approval",
    "save_record",
    "notify",
  ]),
  config: z.record(z.string(), z.unknown()).default({}),
});

export const workflowCreateSchema = z.object({
  name: z.string().min(2).max(140),
  description: z.string().max(1000).optional(),
  triggerType: z.enum(["document_upload", "email_received", "manual", "schedule"]),
  isActive: z.boolean().default(false),
  steps: z.array(workflowStepInputSchema).min(1).max(20),
});

export const teamMemberInviteSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(255),
  role: z.enum(["admin", "manager", "employee"]),
  title: z.string().max(120).optional(),
  temporaryPassword: z.string().min(8).max(128).optional(),
});

export const teamMemberUpdateSchema = z.object({
  role: z.enum(["owner", "admin", "manager", "employee"]),
  title: z.string().max(120).optional(),
});

export const companySettingsUpdateSchema = z.object({
  name: z.string().min(2).max(160),
  industry: z.string().max(120).optional(),
  supportEmail: z.string().email().or(z.literal("")).optional(),
  knowledgeBaseNotes: z.string().max(10000).optional(),
  retentionDays: z.coerce.number().int().min(7).max(3650),
});

export const subscriptionPlanRequestSchema = z.object({
  requestedPlan: z.enum(["free", "starter", "professional", "enterprise"]),
});

export const contactInquirySchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(255),
  company: z.string().max(160).optional(),
  message: z.string().min(10).max(3000),
});
