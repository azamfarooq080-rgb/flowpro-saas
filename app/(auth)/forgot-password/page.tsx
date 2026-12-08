"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [status, setStatus] = React.useState<{ type: "idle" | "success" | "error"; text?: string }>({
    type: "idle",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus({ type: "idle" });
    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      const result = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo,
      });
      if (result.error) {
        setStatus({
          type: "error",
          text: result.error.message || "Could not initiate password reset.",
        });
      } else {
        setStatus({
          type: "success",
          text: "If an account exists for that email, a password reset link has been generated. Check your inbox (or server logs if RESEND_API_KEY is not configured).",
        });
      }
    } catch (err) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to request password reset.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-2 shadow-xl">
      <CardHeader>
        <CardTitle className="text-2xl">Reset your password</CardTitle>
        <CardDescription>
          Enter your work email and we&apos;ll send a secure reset link.
        </CardDescription>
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
            <Label htmlFor="email">Work Email</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending reset link...
              </>
            ) : (
              "Send Reset Link"
            )}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-[#758198]">
          Remembered your password?{" "}
          <Link href="/sign-in" className="font-semibold text-[#3568e8] hover:underline">
            Back to sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
