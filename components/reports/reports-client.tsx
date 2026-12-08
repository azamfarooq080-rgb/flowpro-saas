"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/utils";
import type { CompanyRole } from "@/lib/permissions/rbac";

interface ReportData {
  range: string;
  summary: {
    documentsProcessed: number;
    invoicesExtracted: number;
    emailsClassified: number;
    workflowsCompleted: number;
    failedWorkflows: number;
    estimatedHoursSaved: number;
    aiRequestsCount: number;
    totalTokens: number;
  };
  timeline: Array<{
    period: string;
    documents: number;
    workflowsCompleted: number;
    workflowsFailed: number;
    emails: number;
  }>;
  monthlyUsage: Array<{
    periodKey: string;
    documentsProcessed: number;
    aiRequests: number;
    workflowExecutions: number;
    storageUsedBytes: number;
  }>;
}

export function ReportsClient({
  initialData,
  role,
}: {
  initialData: ReportData;
  role: CompanyRole;
}) {
  const [data, setData] = React.useState<ReportData>(initialData);
  const [range, setRange] = React.useState(initialData.range);
  const [loading, setLoading] = React.useState(false);

  const canExport = role === "owner" || role === "admin" || role === "manager";

  async function handleRangeChange(nextRange: string) {
    setRange(nextRange);
    setLoading(true);
    try {
      const res = await fetch(`/api/reports?range=${encodeURIComponent(nextRange)}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[1.1px] text-[#3568e8]">
            Business Intelligence
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#17243b]">
            Reports & Analytics
          </h1>
          <p className="mt-1 text-sm text-[#758198]">
            All figures below are computed directly from your company&apos;s PostgreSQL records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={range}
            disabled={loading}
            onChange={(e) => handleRangeChange(e.target.value)}
            className="h-10 rounded-lg border border-[#dfe5ef] bg-white px-3 text-sm"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="all">All time</option>
          </select>
          {canExport ? (
            <a href={`/api/reports?range=${encodeURIComponent(range)}&format=csv`}>
              <Button variant="outline">
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            </a>
          ) : null}
        </div>
      </div>

      {/* Summary Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-[#758198]">Documents Processed</p>
          <p className="mt-2 text-2xl font-extrabold text-[#17243b]">
            {data.summary.documentsProcessed}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-[#758198]">Invoices Extracted</p>
          <p className="mt-2 text-2xl font-extrabold text-[#17243b]">
            {data.summary.invoicesExtracted}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-[#758198]">Emails Classified</p>
          <p className="mt-2 text-2xl font-extrabold text-[#17243b]">
            {data.summary.emailsClassified}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-[#758198]">
            Estimated Time Saved (Estimate)
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#3568e8]">
            {data.summary.estimatedHoursSaved} hrs
          </p>
          <p className="mt-1 text-[10px] text-[#8a95a9]">
            Estimate based on 12m/doc, 6m/email, 8m/run
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-[#758198]">Workflows Completed</p>
          <p className="mt-2 text-2xl font-extrabold text-[#139b70]">
            {data.summary.workflowsCompleted}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-[#758198]">Failed Workflow Runs</p>
          <p className="mt-2 text-2xl font-extrabold text-[#dc2626]">
            {data.summary.failedWorkflows}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-[#758198]">AI Requests Logged</p>
          <p className="mt-2 text-2xl font-extrabold text-[#17243b]">
            {data.summary.aiRequestsCount}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-[#758198]">AI Tokens Consumed</p>
          <p className="mt-2 text-2xl font-extrabold text-[#17243b]">
            {data.summary.totalTokens.toLocaleString()}
          </p>
        </Card>
      </div>

      {/* Activity Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Operational Activity Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            {data.timeline.length === 0 ? (
              <div className="grid h-full place-items-center text-xs text-[#758198]">
                No database events recorded during this period yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.timeline}>
                  <CartesianGrid stroke="#edf0f6" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: "#8a95a9" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#8a95a9" }} />
                  <Tooltip />
                  <Bar dataKey="documents" name="Documents" fill="#3568e8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="emails" name="Emails" fill="#7951ca" radius={[4, 4, 0, 0]} />
                  <Bar
                    dataKey="workflowsCompleted"
                    name="Completed Workflows"
                    fill="#139b70"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="workflowsFailed"
                    name="Failed Workflows"
                    fill="#dc2626"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Monthly Activity Table */}
      <Card>
        <CardHeader>
          <CardTitle>Monthly Usage History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#edf0f5] text-[10px] font-semibold uppercase text-[#8993a5]">
                  <th className="py-2.5 pr-3">Period</th>
                  <th className="py-2.5 px-3">Documents Processed</th>
                  <th className="py-2.5 px-3">AI Requests</th>
                  <th className="py-2.5 px-3">Workflow Executions</th>
                  <th className="py-2.5 pl-3">Storage Tracked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f6]">
                {data.monthlyUsage.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#758198]">
                      No monthly usage rows yet.
                    </td>
                  </tr>
                ) : (
                  data.monthlyUsage.map((row) => (
                    <tr key={row.periodKey}>
                      <td className="py-3 pr-3 font-bold text-[#17243b]">{row.periodKey}</td>
                      <td className="py-3 px-3">{row.documentsProcessed}</td>
                      <td className="py-3 px-3">{row.aiRequests}</td>
                      <td className="py-3 px-3">{row.workflowExecutions}</td>
                      <td className="py-3 pl-3">{formatBytes(row.storageUsedBytes)}</td>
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
