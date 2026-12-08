"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, MailCheck, Shield } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { CompanyRole } from "@/lib/permissions/rbac";

export function SettingsClient({
  user,
  company,
  role,
  integrations,
}: {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
  };
  company: {
    id: string;
    name: string;
    industry: string | null;
    supportEmail: string | null;
    knowledgeBaseNotes: string | null;
    retentionDays: number;
  };
  role: CompanyRole;
  integrations: {
    database: boolean;
    openai: boolean;
    blobStorage: boolean;
    transactionalEmail: boolean;
  };
}) {
  const router = useRouter();
  const canEditCompany = role === "owner" || role === "admin";

  const [companyForm, setCompanyForm] = React.useState({
    name: company.name,
    industry: company.industry ?? "",
    supportEmail: company.supportEmail ?? "",
    knowledgeBaseNotes: company.knowledgeBaseNotes ?? "",
    retentionDays: company.retentionDays,
  });
  const [pwForm, setPwForm] = React.useState({
    currentPassword: "",
    newPassword: "",
  });
  const [notice, setNotice] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function handleSaveCompany(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(companyForm),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: "error", text: json.error || "Failed to update settings." });
      } else {
        setNotice({ type: "success", text: "Company workspace settings saved." });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await authClient.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      if (res.error) {
        setNotice({ type: "error", text: res.error.message || "Password change failed." });
      } else {
        setPwForm({ currentPassword: "", newPassword: "" });
        setNotice({ type: "success", text: "Your password has been updated." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleResendVerification() {
    setNotice(null);
    const res = await authClient.sendVerificationEmail({
      email: user.email,
      callbackURL: `${window.location.origin}/verify-email`,
    });
    if (res.error) {
      setNotice({ type: "error", text: res.error.message || "Unable to send verification." });
    } else {
      setNotice({
        type: "success",
        text: "Verification token generated. Check your inbox (or dev server logs if RESEND_API_KEY is not set).",
      });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[1.1px] text-[#3568e8]">
          Workspace Preferences
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-[#17243b]">
          Account & Company Settings
        </h1>
        <p className="mt-1 text-sm text-[#758198]">
          Configure your profile, security credentials, AI knowledge base, and retention policy.
        </p>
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

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Company Settings */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Company Configuration & AI Knowledge Base</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveCompany} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>Company Name</Label>
                  <Input
                    required
                    disabled={!canEditCompany}
                    value={companyForm.name}
                    onChange={(e) =>
                      setCompanyForm((f) => ({ ...f, name: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <Label>Industry</Label>
                  <Input
                    disabled={!canEditCompany}
                    value={companyForm.industry}
                    onChange={(e) =>
                      setCompanyForm((f) => ({ ...f, industry: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>Support Email</Label>
                  <Input
                    type="email"
                    disabled={!canEditCompany}
                    value={companyForm.supportEmail}
                    onChange={(e) =>
                      setCompanyForm((f) => ({ ...f, supportEmail: e.target.value }))
                    }
                    placeholder="support@company.com"
                  />
                </div>
                <div>
                  <Label>Document Retention (Days)</Label>
                  <Input
                    type="number"
                    min={7}
                    max={3650}
                    disabled={!canEditCompany}
                    value={companyForm.retentionDays}
                    onChange={(e) =>
                      setCompanyForm((f) => ({
                        ...f,
                        retentionDays: Number(e.target.value) || 365,
                      }))
                    }
                  />
                </div>
              </div>
              <div>
                <Label>Company Knowledge Base Notes (Used by AI Support Assistant)</Label>
                <Textarea
                  rows={5}
                  disabled={!canEditCompany}
                  value={companyForm.knowledgeBaseNotes}
                  onChange={(e) =>
                    setCompanyForm((f) => ({
                      ...f,
                      knowledgeBaseNotes: e.target.value,
                    }))
                  }
                  placeholder="Enter verified company policies, SLA hours, refund terms, or billing procedures that the AI Support Assistant may cite..."
                />
              </div>
              {canEditCompany ? (
                <Button type="submit" disabled={saving}>
                  Save Company Settings
                </Button>
              ) : (
                <p className="text-xs text-[#758198]">
                  Only Workspace Owners and Admins can modify company settings.
                </p>
              )}
            </form>
          </CardContent>
        </Card>

        {/* User Security & Integrations */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div className="flex items-center gap-2">
                <MailCheck className="h-4 w-4 text-[#3568e8]" />
                <CardTitle>Your Account</CardTitle>
              </div>
              <Badge variant={user.emailVerified ? "success" : "warning"}>
                {user.emailVerified ? "Verified" : "Unverified"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p>
                <strong>Name:</strong> {user.name}
              </p>
              <p>
                <strong>Email:</strong> {user.email}
              </p>
              <p className="capitalize">
                <strong>Workspace Role:</strong> {role}
              </p>
              {!user.emailVerified ? (
                <Button size="sm" variant="outline" onClick={handleResendVerification}>
                  Resend Verification Email
                </Button>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center gap-2 space-y-0">
              <KeyRound className="h-4 w-4 text-[#3568e8]" />
              <CardTitle>Change Password</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="space-y-3">
                <div>
                  <Label>Current Password</Label>
                  <Input
                    type="password"
                    required
                    value={pwForm.currentPassword}
                    onChange={(e) =>
                      setPwForm((f) => ({ ...f, currentPassword: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <Label>New Password (min 8 characters)</Label>
                  <Input
                    type="password"
                    minLength={8}
                    required
                    value={pwForm.newPassword}
                    onChange={(e) =>
                      setPwForm((f) => ({ ...f, newPassword: e.target.value }))
                    }
                  />
                </div>
                <Button type="submit" size="sm" disabled={saving}>
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center gap-2 space-y-0">
              <Shield className="h-4 w-4 text-[#3568e8]" />
              <CardTitle>Environment Integrations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {[
                { label: "Neon PostgreSQL (DATABASE_URL)", ok: integrations.database },
                { label: "OpenAI API (OPENAI_API_KEY)", ok: integrations.openai },
                { label: "Vercel Blob (BLOB_READ_WRITE_TOKEN)", ok: integrations.blobStorage },
                {
                  label: "Transactional Email (RESEND_API_KEY)",
                  ok: integrations.transactionalEmail,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between py-1 border-b border-[#f0f2f6] last:border-0"
                >
                  <span className="text-[#40506b]">{item.label}</span>
                  <Badge variant={item.ok ? "success" : "warning"}>
                    {item.ok ? (
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Configured
                      </span>
                    ) : (
                      "Not Set"
                    )}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
