"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Play, RotateCcw, ShieldAlert, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatRelativeTime } from "@/lib/utils";

interface AuditLogItem {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  createdAt: string;
}

interface JobItem {
  id: string;
  jobType: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  createdAt: string;
}

export function AdminClient({
  companyName,
  stats,
  integrations,
  initialAuditLogs,
  initialJobs,
}: {
  companyName: string;
  stats: {
    memberCount: number;
    documentCount: number;
    pendingJobs: number;
    failedJobs: number;
  };
  integrations: {
    database: boolean;
    openai: boolean;
    blobStorage: boolean;
    transactionalEmail: boolean;
    cronSecret: boolean;
  };
  initialAuditLogs: AuditLogItem[];
  initialJobs: JobItem[];
}) {
  const router = useRouter();
  const [auditLogs, setAuditLogs] = React.useState(initialAuditLogs);
  const [jobs, setJobs] = React.useState(initialJobs);
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);

  async function reloadAdmin() {
    const res = await fetch("/api/admin");
    if (res.ok) {
      const json = await res.json();
      setAuditLogs(json.auditLogs || []);
      setJobs(json.jobs || []);
    }
    router.refresh();
  }

  async function triggerAction(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok) {
        setNotice(`${successMsg} ${JSON.stringify(json.result ?? json.deletedCount ?? "")}`);
        await reloadAdmin();
      } else {
        setNotice(json.error || "Admin action failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[1.1px] text-[#3568e8]">
            Admin Governance
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#17243b]">
            Admin Console — {companyName}
          </h1>
          <p className="mt-1 text-sm text-[#758198]">
            Restricted to Owners and Admins. Inspect background job queues, retention rules, and security audit logs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              triggerAction({ action: "run_retention" }, "Retention cleanup completed.")
            }
          >
            <Trash2 className="h-4 w-4" />
            Run Retention Cleanup
          </Button>
          <Button
            disabled={busy}
            onClick={() =>
              triggerAction({ action: "process_jobs" }, "Queue run finished:")
            }
          >
            <Play className="h-4 w-4" />
            Process Pending Jobs
          </Button>
        </div>
      </div>

      {notice ? (
        <div className="rounded-xl border border-[#dbe6ff] bg-[#eef4ff] px-4 py-3 text-xs font-medium text-[#2454d7]">
          {notice}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs text-[#758198]">Company Members</p>
          <p className="mt-2 text-2xl font-extrabold text-[#17243b]">{stats.memberCount}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#758198]">Stored Documents</p>
          <p className="mt-2 text-2xl font-extrabold text-[#17243b]">{stats.documentCount}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#758198]">Pending Jobs</p>
          <p className="mt-2 text-2xl font-extrabold text-[#3568e8]">{stats.pendingJobs}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#758198]">Failed Jobs</p>
          <p className="mt-2 text-2xl font-extrabold text-[#dc2626]">{stats.failedJobs}</p>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center gap-2 space-y-0">
          <ShieldAlert className="h-4 w-4 text-[#3568e8]" />
          <CardTitle>System & Security Readiness</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Badge variant={integrations.database ? "success" : "danger"}>
            Neon PostgreSQL: {integrations.database ? "Connected" : "Missing"}
          </Badge>
          <Badge variant={integrations.openai ? "success" : "warning"}>
            OpenAI API: {integrations.openai ? "Configured" : "Missing"}
          </Badge>
          <Badge variant={integrations.blobStorage ? "success" : "warning"}>
            Vercel Blob: {integrations.blobStorage ? "Configured" : "Missing"}
          </Badge>
          <Badge variant={integrations.transactionalEmail ? "success" : "neutral"}>
            Email Provider: {integrations.transactionalEmail ? "Configured" : "Not Set"}
          </Badge>
          <Badge variant={integrations.cronSecret ? "success" : "neutral"}>
            Cron Secret: {integrations.cronSecret ? "Configured" : "Optional"}
          </Badge>
        </CardContent>
      </Card>

      {/* Background Jobs */}
      <Card>
        <CardHeader>
          <CardTitle>Database Background Jobs ({jobs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#edf0f5] text-[10px] font-semibold uppercase text-[#8993a5]">
                  <th className="py-2 pr-3">Job Type</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Attempts</th>
                  <th className="py-2 px-3">Last Error</th>
                  <th className="py-2 px-3">Created</th>
                  <th className="py-2 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f6]">
                {jobs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-[#758198]">
                      No background jobs recorded yet.
                    </td>
                  </tr>
                ) : (
                  jobs.map((j) => (
                    <tr key={j.id}>
                      <td className="py-2.5 pr-3 font-semibold">{j.jobType}</td>
                      <td className="py-2.5 px-3">
                        <Badge
                          variant={
                            j.status === "completed"
                              ? "success"
                              : j.status === "failed"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {j.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3">
                        {j.attempts} / {j.maxAttempts}
                      </td>
                      <td className="py-2.5 px-3 max-w-xs truncate text-[#dc2626]">
                        {j.lastError || "—"}
                      </td>
                      <td className="py-2.5 px-3 text-[#758198]">
                        {formatRelativeTime(j.createdAt)}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        {j.status === "failed" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              triggerAction(
                                { action: "retry_job", jobId: j.id },
                                "Job retried:"
                              )
                            }
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Retry
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Audit Logs */}
      <Card>
        <CardHeader>
          <CardTitle>Company Security Audit Logs ({auditLogs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#edf0f5] text-[10px] font-semibold uppercase text-[#8993a5]">
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 px-3">Resource</th>
                  <th className="py-2 px-3">Resource ID</th>
                  <th className="py-2 pl-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f6]">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[#758198]">
                      No audit events recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#17243b]">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-3 capitalize">{log.resourceType}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#758198]">
                        {log.resourceId || "—"}
                      </td>
                      <td className="py-2.5 pl-3 text-[#758198]">
                        {formatRelativeTime(log.createdAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
