"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, CreditCard } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatBytes } from "@/lib/utils";
import type { PlanDefinition, PlanTier } from "@/lib/billing/plans";
import type { CompanyRole } from "@/lib/permissions/rbac";

export function SubscriptionClient({
  currentPlan,
  status,
  requestedPlan,
  usage,
  limits,
  plans,
  role,
}: {
  currentPlan: PlanTier;
  status: string;
  requestedPlan: string | null;
  usage: {
    periodKey: string;
    documentsProcessed: number;
    aiRequests: number;
    workflowExecutions: number;
    storageUsedBytes: number;
  };
  limits: {
    documents: number;
    aiRequests: number;
    workflows: number;
    storageMb: number;
  };
  plans: PlanDefinition[];
  role: CompanyRole;
}) {
  const router = useRouter();
  const [busyPlan, setBusyPlan] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const isOwner = role === "owner";
  const pct = (val: number, max: number) =>
    max > 0 ? Math.min(100, Math.round((val / max) * 100)) : 0;

  async function handlePlanRequest(planId: PlanTier) {
    setBusyPlan(planId);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestedPlan: planId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to update plan request.");
      } else {
        setNotice(json.message);
        router.refresh();
      }
    } finally {
      setBusyPlan(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[1.1px] text-[#3568e8]">
          Billing & Quotas
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-[#17243b]">
          Subscription & Usage
        </h1>
        <p className="mt-1 text-sm text-[#758198]">
          Track monthly consumption and manage your modular SaaS subscription tier.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-[#dbe6ff] bg-[#eef4ff] p-3.5 text-xs text-[#2454d7]">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <strong>Modular Billing Architecture:</strong> Paid subscriptions require a verified payment provider integration (such as Stripe Checkout & signed webhooks). Selecting a paid tier records a pending upgrade request without simulating fake payments.
        </div>
      </div>

      {notice ? (
        <div className="rounded-xl border border-[#bbf7d0] bg-[#e8f8f1] p-3.5 text-xs font-medium text-[#12845f]">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3.5 text-xs font-medium text-[#dc2626]">
          {error}
        </div>
      ) : null}

      {/* Current Usage */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[#3568e8]" />
            <CardTitle>Current Usage ({usage.periodKey})</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="default" className="capitalize">
              Plan: {currentPlan}
            </Badge>
            <Badge variant={status === "pending_upgrade" ? "warning" : "success"}>
              {status.replace("_", " ")}
            </Badge>
            {requestedPlan ? (
              <Badge variant="purple">Requested: {requestedPlan}</Badge>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="font-semibold">Documents</span>
              <span className="text-[#758198]">
                {usage.documentsProcessed} / {limits.documents}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#eef1f6] overflow-hidden">
              <div
                className="h-full bg-[#3568e8]"
                style={{ width: `${pct(usage.documentsProcessed, limits.documents)}%` }}
              />
            </div>
          </div>
          <div>
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="font-semibold">AI Requests</span>
              <span className="text-[#758198]">
                {usage.aiRequests} / {limits.aiRequests}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#eef1f6] overflow-hidden">
              <div
                className="h-full bg-[#7951ca]"
                style={{ width: `${pct(usage.aiRequests, limits.aiRequests)}%` }}
              />
            </div>
          </div>
          <div>
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="font-semibold">Workflow Runs</span>
              <span className="text-[#758198]">
                {usage.workflowExecutions} / {limits.workflows}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#eef1f6] overflow-hidden">
              <div
                className="h-full bg-[#139b70]"
                style={{ width: `${pct(usage.workflowExecutions, limits.workflows)}%` }}
              />
            </div>
          </div>
          <div>
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="font-semibold">Blob Storage</span>
              <span className="text-[#758198]">
                {formatBytes(usage.storageUsedBytes)} / {limits.storageMb} MB
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#eef1f6] overflow-hidden">
              <div
                className="h-full bg-[#d58a25]"
                style={{
                  width: `${pct(
                    usage.storageUsedBytes,
                    limits.storageMb * 1024 * 1024
                  )}%`,
                }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Plans Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((p) => {
          const isCurrent = currentPlan === p.id;
          return (
            <Card
              key={p.id}
              className={`flex flex-col p-5 ${
                isCurrent ? "border-[#3568e8] ring-2 ring-[#3568e8]/15" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[#17243b]">{p.name}</h3>
                {isCurrent ? <Badge variant="success">Active</Badge> : null}
              </div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-2xl font-extrabold text-[#17243b]">
                  {p.monthlyPriceUsd === null ? "Custom" : `$${p.monthlyPriceUsd}`}
                </span>
                {p.monthlyPriceUsd !== null ? (
                  <span className="text-xs text-[#758198]">/month</span>
                ) : null}
              </div>
              <p className="mt-2 text-xs text-[#65738b]">{p.tagline}</p>
              <ul className="mt-4 flex-1 space-y-2 text-xs text-[#40506b]">
                {p.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#139b70] mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
              <Button
                className="mt-5 w-full"
                variant={isCurrent ? "outline" : "default"}
                disabled={!isOwner || isCurrent || busyPlan === p.id}
                onClick={() => handlePlanRequest(p.id)}
              >
                {isCurrent
                  ? "Current Plan"
                  : !isOwner
                    ? "Owner Required"
                    : busyPlan === p.id
                      ? "Saving..."
                      : p.id === "free"
                        ? "Switch to Free"
                        : "Request Upgrade"}
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
