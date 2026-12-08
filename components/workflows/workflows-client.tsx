"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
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

interface WorkflowStepItem {
  id?: string;
  stepOrder: number;
  name: string;
  stepType:
    | "trigger"
    | "ai_extract"
    | "ai_classify"
    | "validate"
    | "approval"
    | "save_record"
    | "notify";
  config: Record<string, unknown>;
}

interface WorkflowRunItem {
  id: string;
  workflowId: string;
  status: string;
  currentStepOrder: number;
  errorMessage: string | null;
  retryCount: number;
  stepLogs: Array<{
    stepOrder: number;
    name: string;
    status: string;
    message: string;
    timestamp: string;
  }>;
  createdAt: string;
}

export interface WorkflowItem {
  id: string;
  name: string;
  description: string | null;
  triggerType: string;
  status: string;
  isActive: boolean;
  totalRuns: number;
  successfulRuns: number;
  failedRuns: number;
  steps: WorkflowStepItem[];
  runs: WorkflowRunItem[];
}

const STEP_TYPE_COLORS: Record<string, string> = {
  trigger: "border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]",
  ai_extract: "border-[#ddd6fe] bg-[#f5f3ff] text-[#6d28d9]",
  ai_classify: "border-[#ddd6fe] bg-[#f5f3ff] text-[#6d28d9]",
  validate: "border-[#bae6fd] bg-[#f0f9ff] text-[#0369a1]",
  approval: "border-[#fde68a] bg-[#fffbeb] text-[#b45309]",
  save_record: "border-[#bbf7d0] bg-[#ecfdf5] text-[#047857]",
  notify: "border-[#e2e8f0] bg-[#f8fafc] text-[#334155]",
};

export function WorkflowsClient({
  initialWorkflows,
  role,
}: {
  initialWorkflows: WorkflowItem[];
  role: CompanyRole;
}) {
  const router = useRouter();
  const [workflows, setWorkflows] = React.useState<WorkflowItem[]>(initialWorkflows);
  const [builderOpen, setBuilderOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [form, setForm] = React.useState<{
    name: string;
    description: string;
    triggerType: "document_upload" | "email_received" | "manual" | "schedule";
    isActive: boolean;
    steps: WorkflowStepItem[];
  }>({
    name: "",
    description: "",
    triggerType: "manual",
    isActive: true,
    steps: [
      { stepOrder: 1, name: "Trigger Event", stepType: "trigger", config: {} },
      { stepOrder: 2, name: "Extract / Classify with AI", stepType: "ai_extract", config: {} },
      { stepOrder: 3, name: "Request Human Approval", stepType: "approval", config: {} },
      { stepOrder: 4, name: "Save Verified Record", stepType: "save_record", config: {} },
      { stepOrder: 5, name: "Notify Team", stepType: "notify", config: {} },
    ],
  });

  const canManage = role === "owner" || role === "admin" || role === "manager";

  async function refreshWorkflows() {
    const res = await fetch("/api/workflows");
    if (res.ok) {
      const json = await res.json();
      setWorkflows(json.workflows || []);
    }
    router.refresh();
  }

  function openCreateModal() {
    setEditingId(null);
    setForm({
      name: "",
      description: "",
      triggerType: "manual",
      isActive: true,
      steps: [
        { stepOrder: 1, name: "Trigger Event", stepType: "trigger", config: {} },
        { stepOrder: 2, name: "Validate Fields", stepType: "validate", config: {} },
        { stepOrder: 3, name: "Request Human Approval", stepType: "approval", config: {} },
        { stepOrder: 4, name: "Notify User", stepType: "notify", config: {} },
      ],
    });
    setBuilderOpen(true);
  }

  function openEditModal(wf: WorkflowItem) {
    setEditingId(wf.id);
    setForm({
      name: wf.name,
      description: wf.description ?? "",
      triggerType: wf.triggerType as
        | "document_upload"
        | "email_received"
        | "manual"
        | "schedule",
      isActive: wf.isActive,
      steps: wf.steps.map((s, idx) => ({
        stepOrder: idx + 1,
        name: s.name,
        stepType: s.stepType,
        config: s.config ?? {},
      })),
    });
    setBuilderOpen(true);
  }

  async function handleSaveWorkflow(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const payload = {
      ...form,
      steps: form.steps.map((s, idx) => ({
        ...s,
        stepOrder: idx + 1,
      })),
    };

    const url = editingId ? `/api/workflows/${editingId}` : "/api/workflows";
    const method = editingId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setNotice({ type: "error", text: json.error || "Unable to save workflow." });
      return;
    }

    setBuilderOpen(false);
    setNotice({
      type: "success",
      text: editingId ? "Workflow updated." : "Workflow created.",
    });
    await refreshWorkflows();
  }

  async function handleToggleActive(wf: WorkflowItem) {
    setBusyId(wf.id);
    const res = await fetch(`/api/workflows/${wf.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !wf.isActive }),
    });
    setBusyId(null);
    if (res.ok) await refreshWorkflows();
  }

  async function handleRunWorkflow(wfId: string) {
    setBusyId(wfId);
    setNotice(null);
    const res = await fetch(`/api/workflows/${wfId}/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const json = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setNotice({ type: "error", text: json.error || "Failed to execute workflow." });
      return;
    }
    setNotice({
      type: "success",
      text:
        json.run?.status === "awaiting_approval"
          ? "Workflow run started and paused at human approval gate."
          : `Workflow run status: ${json.run?.status ?? "queued"}.`,
    });
    await refreshWorkflows();
  }

  async function handleRunAction(
    wfId: string,
    runId: string,
    action: "approve" | "retry"
  ) {
    setBusyId(runId);
    const res = await fetch(`/api/workflows/${wfId}/run`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runId, action }),
    });
    const json = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setNotice({ type: "error", text: json.error || `Failed to ${action} run.` });
      return;
    }
    setNotice({ type: "success", text: `Workflow run ${action} completed.` });
    await refreshWorkflows();
  }

  async function handleDeleteWorkflow(wf: WorkflowItem) {
    if (!confirm(`Delete workflow "${wf.name}" and its execution history?`)) return;
    const res = await fetch(`/api/workflows/${wf.id}`, { method: "DELETE" });
    if (res.ok) {
      setNotice({ type: "success", text: `Deleted "${wf.name}".` });
      await refreshWorkflows();
    }
  }

  const allRuns = workflows
    .flatMap((w) => w.runs.map((r) => ({ ...r, workflowName: w.name })))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[1.1px] text-[#3568e8]">
            Automation Engine
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#17243b]">
            Visual Workflow Builder & Execution Monitor
          </h1>
          <p className="mt-1 text-sm text-[#758198]">
            Build multi-step business pipelines with PostgreSQL-backed runs, approval checkpoints, and retry handling.
          </p>
        </div>
        {canManage ? (
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            New Workflow
          </Button>
        ) : null}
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

      {/* Workflow Cards with Visual Step Pipeline */}
      <div className="space-y-4">
        {workflows.map((wf) => (
          <Card key={wf.id} className="p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <GitBranch className="h-4 w-4 text-[#3568e8]" />
                  <h2 className="text-base font-bold text-[#17243b]">{wf.name}</h2>
                  <Badge variant={wf.isActive ? "success" : "warning"}>
                    {wf.isActive ? "Active" : wf.status}
                  </Badge>
                  <Badge variant="neutral">Trigger: {wf.triggerType.replace("_", " ")}</Badge>
                </div>
                {wf.description ? (
                  <p className="mt-1 text-xs text-[#65738b]">{wf.description}</p>
                ) : null}
                <p className="mt-1 text-[11px] text-[#8a95a9]">
                  {wf.totalRuns} runs · {wf.successfulRuns} succeeded · {wf.failedRuns} failed
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  disabled={!wf.isActive || busyId === wf.id}
                  onClick={() => handleRunWorkflow(wf.id)}
                >
                  <Play className="h-3.5 w-3.5" />
                  Run Now
                </Button>
                {canManage ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === wf.id}
                      onClick={() => handleToggleActive(wf)}
                    >
                      {wf.isActive ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          Activate
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditModal(wf)}
                    >
                      Edit Flow
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteWorkflow(wf)}
                      aria-label="Delete workflow"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#dc2626]" />
                    </Button>
                  </>
                ) : null}
              </div>
            </div>

            {/* Visual Horizontal Node Pipeline */}
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#eef1f6] bg-[#fafcff] p-3.5">
              {wf.steps.map((step, idx) => (
                <React.Fragment key={step.id ?? idx}>
                  <div
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      STEP_TYPE_COLORS[step.stepType] ?? STEP_TYPE_COLORS.notify
                    }`}
                  >
                    <span className="mr-1.5 opacity-70">{step.stepOrder}.</span>
                    {step.name}
                  </div>
                  {idx < wf.steps.length - 1 ? (
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#8a95a9]" />
                  ) : null}
                </React.Fragment>
              ))}
            </div>
          </Card>
        ))}
      </div>

      {/* Execution History */}
      <Card>
        <CardHeader>
          <CardTitle>Workflow Execution History ({allRuns.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#edf0f5] text-[10px] font-semibold uppercase text-[#8993a5]">
                  <th className="py-2.5 pr-3">Workflow</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Step</th>
                  <th className="py-2.5 px-3">Retries</th>
                  <th className="py-2.5 px-3">Details</th>
                  <th className="py-2.5 px-3">Started</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f6]">
                {allRuns.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#758198]">
                      No workflow executions yet. Click &quot;Run Now&quot; on an active workflow above.
                    </td>
                  </tr>
                ) : (
                  allRuns.map((run) => (
                    <tr key={run.id} className="hover:bg-[#fafcff]">
                      <td className="py-3 pr-3 font-semibold text-[#17243b]">
                        {run.workflowName}
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          variant={
                            run.status === "completed"
                              ? "success"
                              : run.status === "failed"
                                ? "danger"
                                : run.status === "awaiting_approval"
                                  ? "warning"
                                  : "default"
                          }
                        >
                          {run.status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="py-3 px-3">Step {run.currentStepOrder}</td>
                      <td className="py-3 px-3">{run.retryCount}</td>
                      <td className="py-3 px-3 max-w-xs truncate text-[#65738b]">
                        {run.errorMessage ||
                          run.stepLogs?.[run.stepLogs.length - 1]?.message ||
                          "—"}
                      </td>
                      <td className="py-3 px-3 text-[#758198]">
                        {formatRelativeTime(run.createdAt)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex gap-1.5">
                          {run.status === "awaiting_approval" && canManage ? (
                            <Button
                              size="sm"
                              variant="success"
                              disabled={busyId === run.id}
                              onClick={() =>
                                handleRunAction(run.workflowId, run.id, "approve")
                              }
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Approve
                            </Button>
                          ) : null}
                          {run.status === "failed" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === run.id}
                              onClick={() =>
                                handleRunAction(run.workflowId, run.id, "retry")
                              }
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Retry
                            </Button>
                          ) : null}
                          {run.status === "completed" ? (
                            <span className="inline-flex items-center gap-1 text-[#139b70] font-semibold">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Done
                            </span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Visual Workflow Builder Modal */}
      <Modal
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
        title={editingId ? "Edit Workflow Pipeline" : "Create Visual Workflow"}
        description="Configure triggers and ordered automation steps."
      >
        <form onSubmit={handleSaveWorkflow} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Workflow Name</Label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Vendor Invoice Approval"
              />
            </div>
            <div>
              <Label>Trigger Type</Label>
              <select
                value={form.triggerType}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    triggerType: e.target.value as typeof form.triggerType,
                  }))
                }
                className="flex h-10 w-full rounded-lg border border-[#dfe5ef] bg-white px-3 text-sm"
              >
                <option value="manual">Manual Trigger</option>
                <option value="document_upload">Document Upload</option>
                <option value="email_received">Email Received</option>
                <option value="schedule">Schedule</option>
              </select>
            </div>
          </div>

          <div>
            <Label>Description</Label>
            <Textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Describe what this automation processes..."
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Workflow Steps</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    steps: [
                      ...f.steps,
                      {
                        stepOrder: f.steps.length + 1,
                        name: "New Step",
                        stepType: "notify",
                        config: {},
                      },
                    ],
                  }))
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Step
              </Button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {form.steps.map((s, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 rounded-lg border border-[#e8edf4] bg-[#fafcff] p-2.5"
                >
                  <span className="w-6 text-center text-xs font-bold text-[#758198]">
                    {idx + 1}
                  </span>
                  <Input
                    value={s.name}
                    required
                    onChange={(e) => {
                      const next = [...form.steps];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setForm((f) => ({ ...f, steps: next }));
                    }}
                    placeholder="Step name"
                  />
                  <select
                    value={s.stepType}
                    onChange={(e) => {
                      const next = [...form.steps];
                      next[idx] = {
                        ...next[idx],
                        stepType: e.target.value as WorkflowStepItem["stepType"],
                      };
                      setForm((f) => ({ ...f, steps: next }));
                    }}
                    className="h-10 rounded-lg border border-[#dfe5ef] bg-white px-2 text-xs"
                  >
                    <option value="trigger">Trigger</option>
                    <option value="ai_extract">AI Extract</option>
                    <option value="ai_classify">AI Classify</option>
                    <option value="validate">Validate</option>
                    <option value="approval">Human Approval</option>
                    <option value="save_record">Save Record</option>
                    <option value="notify">Notify</option>
                  </select>
                  {form.steps.length > 1 ? (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          steps: f.steps.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#dc2626]" />
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#34435e]">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
            />
            Activate workflow immediately
          </label>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setBuilderOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Workflow</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
