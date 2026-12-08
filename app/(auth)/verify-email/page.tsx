"use client";

import * as React from "react";
import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [state, setState] = React.useState<"verifying" | "verified" | "error" | "idle">(
    token ? "verifying" : "idle"
  );
  const [message, setMessage] = React.useState<string>("");

  React.useEffect(() => {
    if (!token) return;
    let active = true;
    authClient
      .verifyEmail({ query: { token } })
      .then((res) => {
        if (!active) return;
        if (res.error) {
          setState("error");
          setMessage(res.error.message || "Verification link invalid or expired.");
        } else {
          setState("verified");
          setMessage("Your email address has been verified.");
        }
      })
      .catch(() => {
        if (!active) return;
        setState("error");
        setMessage("Unable to verify email.");
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <Card className="p-2 shadow-xl">
      <CardHeader>
        <CardTitle className="text-2xl">Email Verification</CardTitle>
        <CardDescription>Confirm your email address to secure your FlowPro account.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {state === "verifying" ? (
          <div className="flex items-center gap-2 text-sm text-[#40506b]">
            <Loader2 className="h-4 w-4 animate-spin text-[#3568e8]" />
            <span>Verifying your email token...</span>
          </div>
        ) : null}
        {state === "verified" ? (
          <div className="flex items-start gap-2 rounded-lg bg-[#e8f8f1] p-3 text-xs text-[#12845f]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        ) : null}
        {state === "error" ? (
          <div className="flex items-start gap-2 rounded-lg bg-[#fef2f2] p-3 text-xs text-[#dc2626]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        ) : null}
        {state === "idle" ? (
          <p className="text-sm text-[#526079]">
            Check your inbox for a verification link, or request a new one from Account Settings inside your dashboard.
          </p>
        ) : null}
        <Link href="/dashboard" className="block">
          <Button className="w-full">Continue to Dashboard</Button>
        </Link>
      </CardContent>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<Card className="p-6 text-sm text-[#758198]">Loading...</Card>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
