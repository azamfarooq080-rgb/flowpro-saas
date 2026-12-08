"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Send,
  UserCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { formatRelativeTime } from "@/lib/utils";
import type { CompanyRole } from "@/lib/permissions/rbac";

interface MessageRecord {
  id: string;
  role: string;
  content: string;
  questionCategory: string | null;
  citedDocumentIds: string[] | null;
  confidence: string | null;
  requiresHumanHandoff: boolean;
  createdAt: string;
}

export interface ConversationItem {
  id: string;
  title: string;
  questionCategory: string | null;
  needsHumanHandoff: boolean;
  handoffReason: string | null;
  updatedAt: string;
  messages: MessageRecord[];
}

export function AssistantClient({
  initialConversations,
  companyName,
  role,
  openaiConfigured,
}: {
  initialConversations: ConversationItem[];
  companyName: string;
  role: CompanyRole;
  openaiConfigured: boolean;
}) {
  const router = useRouter();
  const [conversations, setConversations] =
    React.useState<ConversationItem[]>(initialConversations);
  const [activeId, setActiveId] = React.useState<string | null>(
    initialConversations[0]?.id ?? null
  );
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const canResolve = role === "owner" || role === "admin" || role === "manager";
  const activeConv = conversations.find((c) => c.id === activeId) ?? null;

  async function refreshConversations(selectId?: string) {
    const res = await fetch("/api/assistant");
    if (res.ok) {
      const json = await res.json();
      setConversations(json.conversations || []);
      if (selectId) setActiveId(selectId);
    }
    router.refresh();
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConv?.id,
          message: input.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Assistant request failed.");
      } else {
        setInput("");
        await refreshConversations(json.conversationId);
      }
    } catch {
      setError("Network error contacting AI Assistant.");
    } finally {
      setSending(false);
    }
  }

  async function handleResolveHandoff(convId: string) {
    const res = await fetch(`/api/assistant/${convId}`, { method: "PATCH" });
    if (res.ok) {
      await refreshConversations(convId);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[1.1px] text-[#3568e8]">
            Support Intelligence
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#17243b]">
            AI Customer Support Assistant
          </h1>
          <p className="mt-1 text-sm text-[#758198]">
            Answers are grounded strictly in {companyName}&apos;s uploaded documents and knowledge notes, with automatic human handoff when uncertain.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setActiveId(null);
            setError(null);
          }}
        >
          <MessageSquarePlus className="h-4 w-4" />
          New Conversation
        </Button>
      </div>

      {!openaiConfigured ? (
        <div className="flex items-start gap-2 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3.5 text-xs text-[#92400e]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>OPENAI_API_KEY is missing.</strong> Configure it in server environment variables to chat with the grounded AI assistant.
          </span>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Conversation History */}
        <Card className="lg:col-span-4 overflow-hidden">
          <CardHeader className="border-b border-[#f0f2f6]">
            <CardTitle>Conversation History ({conversations.length})</CardTitle>
          </CardHeader>
          <div className="divide-y divide-[#f0f2f6] max-h-[560px] overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#758198]">
                No conversations yet. Ask a question to start.
              </p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className={`w-full p-4 text-left transition-colors cursor-pointer ${
                    activeConv?.id === c.id ? "bg-[#eef4ff]" : "hover:bg-[#fafcff]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-[#17243b]">{c.title}</p>
                    <span className="shrink-0 text-[10px] text-[#8a95a9]">
                      {formatRelativeTime(c.updatedAt)}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {c.questionCategory ? (
                      <Badge variant="default">
                        {c.questionCategory.replace("_", " ")}
                      </Badge>
                    ) : null}
                    {c.needsHumanHandoff ? (
                      <Badge variant="warning">Human Handoff</Badge>
                    ) : null}
                  </div>
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Chat Area */}
        <Card className="lg:col-span-8 flex flex-col min-h-[560px]">
          <CardHeader className="border-b border-[#f0f2f6] flex-row items-center justify-between space-y-0">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-[#3568e8]" />
              <div>
                <CardTitle>
                  {activeConv ? activeConv.title : "New Grounded Support Session"}
                </CardTitle>
                <p className="text-[11px] text-[#758198]">
                  Scoped exclusively to {companyName} documents & knowledge base
                </p>
              </div>
            </div>
            {activeConv?.needsHumanHandoff && canResolve ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleResolveHandoff(activeConv.id)}
              >
                <UserCheck className="h-3.5 w-3.5 text-[#139b70]" />
                Resolve Handoff
              </Button>
            ) : null}
          </CardHeader>

          {activeConv?.needsHumanHandoff ? (
            <div className="border-b border-[#fde68a] bg-[#fffbeb] px-4 py-2.5 text-xs text-[#92400e]">
              <strong>Human Handoff Flagged:</strong>{" "}
              {activeConv.handoffReason ||
                "The assistant could not verify this answer from company documents."}
            </div>
          ) : null}

          <CardContent className="flex-1 overflow-y-auto p-5 space-y-4">
            {!activeConv || activeConv.messages.length === 0 ? (
              <div className="py-16 text-center text-xs text-[#758198] max-w-md mx-auto">
                Ask about your uploaded company documents, invoices, or workspace knowledge notes. If information is missing, the assistant will refuse to guess and trigger a human handoff.
              </div>
            ) : (
              activeConv.messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${
                    m.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      m.role === "user"
                        ? "bg-[#3568e8] text-white"
                        : "border border-[#e8edf4] bg-[#fafcff] text-[#17243b]"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.content}</p>
                    {m.role === "assistant" ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-[#758198]">
                        {m.questionCategory ? (
                          <Badge variant="neutral">
                            {m.questionCategory.replace("_", " ")}
                          </Badge>
                        ) : null}
                        {m.confidence ? (
                          <span>Confidence: {Math.round(Number(m.confidence) * 100)}%</span>
                        ) : null}
                        {m.citedDocumentIds && m.citedDocumentIds.length > 0 ? (
                          <span className="flex items-center gap-1 text-[#139b70]">
                            <CheckCircle2 className="h-3 w-3" />
                            {m.citedDocumentIds.length} doc citation(s)
                          </span>
                        ) : null}
                        {m.requiresHumanHandoff ? (
                          <Badge variant="warning">Human review recommended</Badge>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </CardContent>

          <form
            onSubmit={handleSend}
            className="border-t border-[#f0f2f6] p-4 space-y-2"
          >
            {error ? (
              <p className="text-xs font-medium text-[#dc2626]">{error}</p>
            ) : null}
            <div className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a customer or operational question..."
                disabled={sending || !openaiConfigured}
              />
              <Button type="submit" disabled={sending || !openaiConfigured || !input.trim()}>
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
