"use client";

import * as React from "react";
import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") ?? "";
  const [newPassword, setNewPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [status, setStatus] = React.useState<{ type: "idle" | "success" | "error"; text?: string }>({
    type: "idle",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirm) {
      setStatus({ type: "error", text: "Passwords do not match." });
      return;
    }
    if (!token) {
      setStatus({ type: "error", text: "Missing or expired reset token." });
      return;
    }

    setLoading(true);
    setStatus({ type: "idle" });
    try {
      const res = await authClient.resetPassword({
        newPassword,
        token,
      });
      if (res.error) {
        setStatus({ type: "error", text: res.error.message || "Reset failed." });
      } else {
        setStatus({ type: "success", text: "Password updated! Redirecting to sign in..." });
        setTimeout(() => router.push("/sign-in"), 1500);
      }
    } catch (err) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to reset password.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-2 shadow-xl">
      <CardHeader>
        <CardTitle className="text-2xl">Choose a new password</CardTitle>
        <CardDescription>Enter a strong new password for your FlowPro account.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {status.type === "error" ? (
            <div className="flex items-start gap-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3 text-xs text-[#dc2626]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{status.text}</span>
            </div>
          ) : null}
          {status.type === "success" ? (
            <div className="flex items-start gap-2 rounded-lg border border-[#bbf7d0] bg-[#e8f8f1] p-3 text-xs text-[#12845f]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{status.text}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="newPassword">New Password</Label>
            <Input
              id="newPassword"
              type="password"
              minLength={8}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirm Password</Label>
            <Input
              id="confirm"
              type="password"
              minLength={8}
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Updating password...
              </>
            ) : (
              "Update Password"
            )}
          </Button>
        </form>
        <p className="mt-5 text-center text-xs text-[#758198]">
          <Link href="/sign-in" className="font-semibold text-[#3568e8] hover:underline">
            Return to sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<Card className="p-6 text-sm text-[#758198]">Loading...</Card>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
