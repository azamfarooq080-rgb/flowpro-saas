"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  Plus,
  Search,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { formatRelativeTime } from "@/lib/utils";
import type { CompanyRole } from "@/lib/permissions/rbac";

export interface EmailItem {
  id: string;
  subject: string;
  senderName: string | null;
  senderEmail: string;
  body: string;
  isDemo: boolean;
  providerSource: string;
  receivedAt: string;
  classification: {
    id: string;
    category: string;
    priority: string;
    summary: string;
    suggestedReply: string;
    assignedDepartment: string | null;
    replyStatus: string;
    approvedReplyText: string | null;
  } | null;
}

export function InboxClient({
  initialEmails,
  role,
  providerConfigured,
  openaiConfigured,
}: {
  initialEmails: EmailItem[];
  role: CompanyRole;
  providerConfigured: boolean;
  openaiConfigured: boolean;
}) {
  const router = useRouter();
  const [emails, setEmails] = React.useState<EmailItem[]>(initialEmails);
  const [selectedId, setSelectedId] = React.useState<string | null>(
    initialEmails[0]?.id ?? null
  );
  const [query, setQuery] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [priorityFilter, setPriorityFilter] = React.useState("all");
  const [draftsByEmailId, setDraftsByEmailId] = React.useState<Record<string, string>>({});
  const [composeOpen, setComposeOpen] = React.useState(false);
  const [composeForm, setComposeForm] = React.useState({
    subject: "",
    senderName: "",
    senderEmail: "",
    body: "",
  });
  const [loadingAction, setLoadingAction] = React.useState(false);
  const [notice, setNotice] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const canApprove = role === "owner" || role === "admin" || role === "manager";

  const filtered = emails.filter((e) => {
    if (categoryFilter !== "all" && e.classification?.category !== categoryFilter) {
      return false;
    }
    if (priorityFilter !== "all" && e.classification?.priority !== priorityFilter) {
      return false;
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        e.subject.toLowerCase().includes(q) ||
        e.senderEmail.toLowerCase().includes(q) ||
        e.body.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const selected = filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  const replyDraft = selected
    ? (draftsByEmailId[selected.id] ??
        selected.classification?.approvedReplyText ??
        selected.classification?.suggestedReply ??
        "")
    : "";

  async function refreshInbox() {
    const res = await fetch("/api/inbox");
    if (res.ok) {
      const json = await res.json();
      setEmails(json.emails || []);
    }
    router.refresh();
  }

  async function handleLoadDemo() {
    setLoadingAction(true);
    setNotice(null);
    try {
      const res = await fetch("/api/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "load_demo" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: "error", text: json.error || "Failed to load demo emails." });
      } else {
        setNotice({
          type: "success",
          text: `Loaded ${json.demoCount} demonstration emails (marked as Demo Data).`,
        });
        await refreshInbox();
      }
    } finally {
      setLoadingAction(false);
    }
  }

  async function handleClassifySubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoadingAction(true);
    setNotice(null);
    try {
      const res = await fetch("/api/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(composeForm),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: "error", text: json.error || "Classification failed." });
      } else {
        setComposeOpen(false);
        setComposeForm({ subject: "", senderName: "", senderEmail: "", body: "" });
        setNotice({
          type: "success",
          text: "Email classified with OpenAI and suggested reply prepared for human review.",
        });
        await refreshInbox();
        if (json.email?.id) setSelectedId(json.email.id);
      }
    } finally {
      setLoadingAction(false);
    }
  }

  async function handleReplyDecision(replyStatus: "approved" | "rejected") {
    if (!selected) return;
    setLoadingAction(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/inbox/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          replyStatus,
          approvedReplyText: replyDraft,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: "error", text: json.error || "Update failed." });
      } else {
        setNotice({ type: "success", text: json.message });
        await refreshInbox();
      }
    } finally {
      setLoadingAction(false);
    }
  }

  const priorityBadge = (p: string) => {
    if (p === "urgent") return "danger";
    if (p === "high") return "warning";
    if (p === "medium") return "default";
    return "neutral";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[1.1px] text-[#3568e8]">
            Communication Centre
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#17243b]">
            AI Email Classification Inbox
          </h1>
          <p className="mt-1 text-sm text-[#758198]">
            Categorize customer messages, assess priority, and require human approval before replying.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleLoadDemo} disabled={loadingAction}>
            Load Demo Emails
          </Button>
          <Button onClick={() => setComposeOpen(true)}>
            <Plus className="h-4 w-4" />
            Classify Email with AI
          </Button>
        </div>
      </div>

      {/* Provider honesty banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#dbe6ff] bg-[#eef4ff] p-3.5 text-xs text-[#2454d7]">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <strong>Email Provider Status:</strong>{" "}
          {providerConfigured
            ? "Connected — approved replies can be dispatched externally."
            : "No inbound/outbound email provider is connected yet (demonstration & manual ingestion mode active). Approved replies are saved for review and will NOT pretend to send externally until an email provider is configured."}
        </div>
      </div>

      {notice ? (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            notice.type === "error"
              ? "border-[#fecaca] bg-[#fef2f2] text-[#dc2626]"
              : "border-[#bbf7d0] bg-[#e8f8f1] text-[#12845f]"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute top-3 left-3 h-4 w-4 text-[#8a95a9]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search subject, sender, body..."
            className="pl-9"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 rounded-lg border border-[#dfe5ef] bg-white px-3 text-sm"
        >
          <option value="all">All Categories</option>
          <option value="support">Support</option>
          <option value="sales">Sales</option>
          <option value="billing">Billing</option>
          <option value="complaints">Complaints</option>
          <option value="general_inquiries">General Inquiries</option>
          <option value="other">Other</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="h-10 rounded-lg border border-[#dfe5ef] bg-white px-3 text-sm"
        >
          <option value="all">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {/* Master-Detail View */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5 overflow-hidden">
          <CardHeader className="border-b border-[#f0f2f6]">
            <CardTitle>Messages ({filtered.length})</CardTitle>
          </CardHeader>
          <div className="divide-y divide-[#f0f2f6] max-h-[560px] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#758198]">
                No emails yet. Click &quot;Classify Email with AI&quot; or &quot;Load Demo Emails&quot; to test triage.
              </div>
            ) : (
              filtered.map((item) => {
                const isSelected = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isSelected ? "bg-[#eef4ff]" : "hover:bg-[#fafcff]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-[#17243b]">
                        {item.senderName || item.senderEmail}
                      </span>
                      <span className="shrink-0 text-[10px] text-[#8a95a9]">
                        {formatRelativeTime(item.receivedAt)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-[#34435e]">
                      {item.subject}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {item.classification ? (
                        <>
                          <Badge variant="purple">
                            {item.classification.category.replace("_", " ")}
                          </Badge>
                          <Badge variant={priorityBadge(item.classification.priority)}>
                            {item.classification.priority}
                          </Badge>
                        </>
                      ) : null}
                      {item.isDemo ? (
                        <Badge variant="neutral">Demo Data</Badge>
                      ) : null}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        <Card className="lg:col-span-7">
          {selected ? (
            <CardContent className="p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f0f2f6] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-[#17243b]">{selected.subject}</h2>
                    {selected.isDemo ? <Badge variant="neutral">Demonstration Data</Badge> : null}
                  </div>
                  <p className="mt-1 text-xs text-[#758198]">
                    From: {selected.senderName ? `${selected.senderName} ` : ""}
                    &lt;{selected.senderEmail}&gt;
                  </p>
                </div>
                {selected.classification ? (
                  <div className="flex items-center gap-2">
                    <Badge variant="purple">
                      {selected.classification.category.replace("_", " ")}
                    </Badge>
                    <Badge variant={priorityBadge(selected.classification.priority)}>
                      {selected.classification.priority}
                    </Badge>
                  </div>
                ) : null}
              </div>

              <div className="rounded-xl border border-[#e8edf4] bg-[#fafcff] p-4 text-sm text-[#40506b] whitespace-pre-wrap">
                {selected.body}
              </div>

              {selected.classification ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#e6eaff] bg-[#f4f7ff] p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#2454d7]">
                      <Sparkles className="h-4 w-4" />
                      <span>
                        AI Summary · Routed to{" "}
                        {selected.classification.assignedDepartment || "General"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#34435e]">
                      {selected.classification.summary}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Suggested Reply (Requires Human Approval)</Label>
                      <Badge
                        variant={
                          selected.classification.replyStatus === "approved" ||
                          selected.classification.replyStatus === "sent"
                            ? "success"
                            : selected.classification.replyStatus === "rejected"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {selected.classification.replyStatus.replace("_", " ")}
                      </Badge>
                    </div>
                    <Textarea
                      rows={5}
                      value={replyDraft}
                      disabled={!canApprove}
                      onChange={(e) => {
                        if (!selected) return;
                        setDraftsByEmailId((prev) => ({
                          ...prev,
                          [selected.id]: e.target.value,
                        }));
                      }}
                    />
                  </div>

                  {canApprove ? (
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        variant="outline"
                        disabled={loadingAction}
                        onClick={() => handleReplyDecision("rejected")}
                      >
                        <XCircle className="h-4 w-4 text-[#dc2626]" />
                        Reject Draft
                      </Button>
                      <Button
                        variant="success"
                        disabled={loadingAction}
                        onClick={() => handleReplyDecision("approved")}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Approve Reply
                      </Button>
                    </div>
                  ) : (
                    <p className="text-xs text-[#758198]">
                      Manager, Admin, or Owner role required to approve email replies.
                    </p>
                  )}
                </div>
              ) : null}
            </CardContent>
          ) : (
            <CardContent className="p-12 text-center text-sm text-[#758198]">
              <Mail className="mx-auto h-8 w-8 text-[#cbd7ec]" />
              <p className="mt-2">Select an email to inspect AI classification and reply draft.</p>
            </CardContent>
          )}
        </Card>
      </div>

      {/* Classify New Email Modal */}
      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Ingest & Classify Email with OpenAI"
        description={
          openaiConfigured
            ? "Analyze an inbound message with OpenAI to categorize, score priority, summarize, and draft a reply."
            : "OPENAI_API_KEY is not configured. Configure it in .env.local or Vercel to classify live emails."
        }
      >
        <form onSubmit={handleClassifySubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Sender Name</Label>
              <Input
                value={composeForm.senderName}
                onChange={(e) =>
                  setComposeForm((f) => ({ ...f, senderName: e.target.value }))
                }
                placeholder="Jane Doe"
              />
            </div>
            <div>
              <Label>Sender Email</Label>
              <Input
                type="email"
                required
                value={composeForm.senderEmail}
                onChange={(e) =>
                  setComposeForm((f) => ({ ...f, senderEmail: e.target.value }))
                }
                placeholder="customer@example.com"
              />
            </div>
          </div>
          <div>
            <Label>Subject</Label>
            <Input
              required
              value={composeForm.subject}
              onChange={(e) =>
                setComposeForm((f) => ({ ...f, subject: e.target.value }))
              }
              placeholder="Billing question regarding monthly invoice"
            />
          </div>
          <div>
            <Label>Email Body</Label>
            <Textarea
              required
              rows={5}
              value={composeForm.body}
              onChange={(e) =>
                setComposeForm((f) => ({ ...f, body: e.target.value }))
              }
              placeholder="Paste the customer message content..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setComposeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loadingAction || !openaiConfigured}>
              {loadingAction ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Classifying...
                </>
              ) : (
                "Classify with AI"
              )}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
