"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  GitBranch,
  Mail,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatBytes, formatRelativeTime } from "@/lib/utils";

interface OverviewProps {
  userName: string;
  companyName: string;
  metrics: {
    documentsProcessed: number;
    automatedTasks: number;
    estimatedHoursSaved: number;
    workflowSuccessRate: number | null;
    totalWorkflowRuns: number;
  };
  chartData: Array<{
    date: string;
    completed: number;
    pendingOrFailed: number;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    resourceType: string;
    createdAt: string;
  }>;
  activeWorkflows: Array<{
    id: string;
    name: string;
    totalRuns: number;
    status: string;
    isActive: boolean;
  }>;
  usage: {
    documentsProcessed: number;
    documentLimit: number;
    workflowExecutions: number;
    workflowLimit: number;
    aiRequests: number;
    aiLimit: number;
    storageUsedBytes: number;
    storageLimitMb: number;
  };
  integrationsReady: {
    openai: boolean;
    blob: boolean;
  };
}

export function OverviewClient({
  userName,
  companyName,
  metrics,
  chartData,
  recentActivity,
  activeWorkflows,
  usage,
  integrationsReady,
}: OverviewProps) {
  const router = useRouter();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [uploadNotice, setUploadNotice] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const firstName = userName.split(" ")[0] || userName;
  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  async function handleQuickUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/documents", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setUploadNotice({ type: "error", text: json.error || "Upload failed." });
      } else {
        setUploadNotice({
          type: "success",
          text: json.queued
            ? `${file.name} uploaded and queued for processing.`
            : `${file.name} uploaded and processed by AI.`,
        });
        router.refresh();
      }
    } catch {
      setUploadNotice({ type: "error", text: "Network error uploading file." });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  const pct = (val: number, max: number) =>
    max > 0 ? Math.min(100, Math.round((val / max) * 100)) : 0;

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept=".pdf,.png,.jpg,.jpeg,.docx"
        onChange={handleQuickUpload}
      />

      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[1.1px] text-[#3568e8]">
            {todayLabel} · {companyName}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#17243b]">
            Good day, {firstName}
          </h1>
          <p className="mt-1 text-sm text-[#758198]">
            Live operational overview calculated directly from your company&apos;s PostgreSQL records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/dashboard/reports">
            <Button variant="outline" size="sm">
              View Reports
            </Button>
          </Link>
          <Button
            size="sm"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Uploading..." : "Upload Document"}
          </Button>
        </div>
      </div>

      {uploadNotice ? (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            uploadNotice.type === "error"
              ? "border-[#fecaca] bg-[#fef2f2] text-[#dc2626]"
              : "border-[#bbf7d0] bg-[#e8f8f1] text-[#12845f]"
          }`}
        >
          {uploadNotice.text}{" "}
          <Link href="/dashboard/documents" className="underline font-bold ml-1">
            Open Documents →
          </Link>
        </div>
      ) : null}

      {(!integrationsReady.openai || !integrationsReady.blob) && (
        <div className="rounded-xl border border-[#dbe6ff] bg-[#eef4ff] px-4 py-3 text-xs text-[#2454d7] flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Integration status:</strong>{" "}
            {!integrationsReady.blob && "BLOB_READ_WRITE_TOKEN missing (document uploads paused). "}
            {!integrationsReady.openai && "OPENAI_API_KEY missing (AI extraction & assistant paused)."}
          </span>
          <Link href="/dashboard/settings" className="font-bold underline">
            Check Settings →
          </Link>
        </div>
      )}

      {/* KPI Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5 flex items-center gap-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#edf3ff] text-[#3568e8]">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#758198]">Documents Processed</p>
            <p className="mt-1 font-[family-name:var(--font-heading)] text-2xl font-extrabold text-[#17243b]">
              {metrics.documentsProcessed.toLocaleString()}
            </p>
            <p className="text-[11px] text-[#758198]">Live company total</p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#e8f8f1] text-[#15966b]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#758198]">Automated Tasks</p>
            <p className="mt-1 font-[family-name:var(--font-heading)] text-2xl font-extrabold text-[#17243b]">
              {metrics.automatedTasks.toLocaleString()}
            </p>
            <p className="text-[11px] text-[#758198]">Runs + emails triaged</p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#f2edff] text-[#8655dc]">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#758198]">Time Saved (Estimate)</p>
            <p className="mt-1 font-[family-name:var(--font-heading)] text-2xl font-extrabold text-[#17243b]">
              {metrics.estimatedHoursSaved} hrs
            </p>
            <p className="text-[11px] text-[#758198]">Estimated from DB volume</p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#fff4e5] text-[#d58a25]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#758198]">Workflow Success Rate</p>
            <p className="mt-1 font-[family-name:var(--font-heading)] text-2xl font-extrabold text-[#17243b]">
              {metrics.workflowSuccessRate !== null ? `${metrics.workflowSuccessRate}%` : "N/A"}
            </p>
            <p className="text-[11px] text-[#758198]">
              {metrics.totalWorkflowRuns} total workflow run(s)
            </p>
          </div>
        </Card>
      </div>

      {/* Main 3-Column Grid */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Workflow Performance Chart */}
        <Card className="lg:col-span-5 flex flex-col">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Workflow Performance</CardTitle>
              <p className="text-[11px] text-[#758198]">Last 7 days (actual DB runs)</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#758198]">
              <span className="flex items-center gap-1">
                <i className="inline-block h-2 w-2 rounded-full bg-[#3568e8]" />
                Completed
              </span>
              <span className="flex items-center gap-1">
                <i className="inline-block h-2 w-2 rounded-full bg-[#a98be9]" />
                Pending/Failed
              </span>
            </div>
          </CardHeader>
          <CardContent className="flex-1 pt-2">
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="fpArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3568e8" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#3568e8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#edf0f6" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#8a95a9" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#8a95a9" }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="completed"
                    stroke="#3568e8"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#fpArea)"
                  />
                  <Area
                    type="monotone"
                    dataKey="pendingOrFailed"
                    stroke="#a98be9"
                    strokeWidth={2}
                    fillOpacity={0}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card className="lg:col-span-4 flex flex-col">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Recent Activity</CardTitle>
            <Link href="/dashboard/reports">
              <Button variant="outline" size="sm">
                View all →
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="flex-1 divide-y divide-[#f0f2f6]">
            {recentActivity.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#758198]">
                No recorded events yet. Upload a document or run a workflow to see live activity.
              </p>
            ) : (
              recentActivity.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#17243b]">
                      {item.action}
                    </p>
                    <p className="text-[11px] text-[#758198] capitalize">
                      Resource: {item.resourceType}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] text-[#8a95a9]">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="lg:col-span-3 flex flex-col">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Quick Actions</CardTitle>
            <span className="text-[11px] text-[#758198]">Shortcuts</span>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center gap-2.5 rounded-[9px] bg-[#3568e8] px-3 py-2.5 text-left text-xs font-semibold text-white hover:bg-[#2454d7] cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>Upload a document</span>
            </button>
            <Link
              href="/dashboard/workflows"
              className="flex w-full items-center gap-2.5 rounded-[9px] border border-[#e8edf4] bg-white px-3 py-2.5 text-xs font-semibold text-[#34435e] hover:border-[#b9cbf4] hover:bg-[#f8faff]"
            >
              <GitBranch className="h-4 w-4 text-[#3568e8]" />
              <span>Create or run workflow</span>
            </Link>
            <Link
              href="/dashboard/inbox"
              className="flex w-full items-center gap-2.5 rounded-[9px] border border-[#e8edf4] bg-white px-3 py-2.5 text-xs font-semibold text-[#34435e] hover:border-[#b9cbf4] hover:bg-[#f8faff]"
            >
              <Mail className="h-4 w-4 text-[#7951ca]" />
              <span>Open email inbox</span>
            </Link>
            <Link
              href="/dashboard/assistant"
              className="flex w-full items-center gap-2.5 rounded-[9px] border border-[#e8edf4] bg-white px-3 py-2.5 text-xs font-semibold text-[#34435e] hover:border-[#b9cbf4] hover:bg-[#f8faff]"
            >
              <Sparkles className="h-4 w-4 text-[#139b70]" />
              <span>Ask AI Assistant</span>
            </Link>

            <div className="mt-3 rounded-xl border border-[#e6eaff] bg-gradient-to-br from-[#eff4ff] to-[#f5f0ff] p-3.5">
              <p className="text-xs font-bold text-[#17243b]">Make work flow with AI</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#6e7a91]">
                Configure approval gates and knowledge notes to keep human oversight on every decision.
              </p>
              <Link
                href="/dashboard/settings"
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#315fda] hover:underline"
              >
                Configure workspace <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid: Active Workflows & Usage Summary */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Active Workflows</CardTitle>
            <Link href="/dashboard/workflows">
              <Button variant="outline" size="sm">
                Manage →
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#edf0f5] text-[10px] font-semibold uppercase text-[#8993a5]">
                    <th className="py-2.5 pr-3">Workflow</th>
                    <th className="py-2.5 px-3">Runs</th>
                    <th className="py-2.5 pl-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f2f6]">
                  {activeWorkflows.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-6 text-center text-[#758198]">
                        No workflows created yet.
                      </td>
                    </tr>
                  ) : (
                    activeWorkflows.map((wf) => (
                      <tr key={wf.id}>
                        <td className="py-3 pr-3 font-semibold text-[#17243b]">{wf.name}</td>
                        <td className="py-3 px-3 text-[#526079]">{wf.totalRuns}</td>
                        <td className="py-3 pl-3">
                          <Badge variant={wf.isActive ? "success" : "warning"}>
                            {wf.isActive ? "Active" : wf.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Usage Summary</CardTitle>
            <span className="text-[11px] text-[#758198]">Current billing period</span>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="font-semibold text-[#17243b]">AI Document Processing</span>
                <span className="text-[#758198]">
                  {usage.documentsProcessed} / {usage.documentLimit}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#eef1f6]">
                <div
                  className="h-full rounded-full bg-[#3568e8]"
                  style={{ width: `${pct(usage.documentsProcessed, usage.documentLimit)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="font-semibold text-[#17243b]">Workflow Executions</span>
                <span className="text-[#758198]">
                  {usage.workflowExecutions} / {usage.workflowLimit}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#eef1f6]">
                <div
                  className="h-full rounded-full bg-[#16a276]"
                  style={{ width: `${pct(usage.workflowExecutions, usage.workflowLimit)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="font-semibold text-[#17243b]">AI Requests</span>
                <span className="text-[#758198]">
                  {usage.aiRequests} / {usage.aiLimit}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#eef1f6]">
                <div
                  className="h-full rounded-full bg-[#9870e6]"
                  style={{ width: `${pct(usage.aiRequests, usage.aiLimit)}%` }}
                />
              </div>
            </div>

            <div className="pt-1 flex items-center justify-between text-xs text-[#758198]">
              <span>
                Storage used: <strong>{formatBytes(usage.storageUsedBytes)}</strong> /{" "}
                {usage.storageLimitMb} MB
              </span>
              <Link
                href="/dashboard/subscription"
                className="font-semibold text-[#3568e8] hover:underline"
              >
                View plan →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
