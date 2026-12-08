"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  ChevronDown,
  FileText,
  GitBranch,
  Layers,
  Mail,
  Play,
  ShieldCheck,
  Sparkles,
  Truck,
  Calculator,
  Briefcase,
  BarChart3,
  Clock,
  Lock,
} from "lucide-react";
import { FlowProLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { SUBSCRIPTION_PLANS } from "@/lib/billing/plans";

const FEATURES = [
  {
    icon: FileText,
    title: "AI Document & Invoice Extraction",
    desc: "Upload PDFs, scanned JPG/PNGs, or DOCX files to extract line items, vendor names, totals, and tax with schema validation and human approval.",
    tone: "bg-[#edf3ff] text-[#3568e8]",
  },
  {
    icon: Mail,
    title: "Intelligent Email Classification",
    desc: "Automatically classify inbound messages into Support, Sales, Billing, or Complaints with priority scoring and human-approved reply drafts.",
    tone: "bg-[#f2edff] text-[#7951ca]",
  },
  {
    icon: GitBranch,
    title: "Visual Workflow Automation",
    desc: "Orchestrate multi-step pipelines with database-backed job queues, approval gates, automatic retries, and full execution history.",
    tone: "bg-[#e8f8f1] text-[#139b70]",
  },
  {
    icon: Bot,
    title: "Company-Grounded AI Assistant",
    desc: "Deliver accurate support answers grounded strictly in your company's uploaded documents and knowledge notes, with instant human handoff.",
    tone: "bg-[#fff4e5] text-[#d58a25]",
  },
  {
    icon: BarChart3,
    title: "Real-Time Operations Analytics",
    desc: "Measure documents processed, workflow completion rates, AI usage, and estimated time saved with interactive charts and CSV exports.",
    tone: "bg-[#edf3ff] text-[#3568e8]",
  },
  {
    icon: ShieldCheck,
    title: "Multi-Tenant Security & RBAC",
    desc: "Strict company-level data isolation, role-based access (Owner, Admin, Manager, Employee), private Blob storage, and audit trails.",
    tone: "bg-[#e8f8f1] text-[#139b70]",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Ingest Documents & Messages",
    desc: "Upload invoices, contracts, and reports to encrypted private storage, or route customer emails into your company triage queue.",
  },
  {
    step: "02",
    title: "AI Parses & Validates Output",
    desc: "Server-side OpenAI pipelines extract structured fields and classify intent while neutralizing prompt injection and validating against strict Zod schemas.",
  },
  {
    step: "03",
    title: "Human-in-the-Loop Approval",
    desc: "Managers review extracted invoice fields, approve suggested email replies, and resolve workflow approval gates before records finalize.",
  },
  {
    step: "04",
    title: "Audit, Measure & Export",
    desc: "Every action is logged for compliance. Track throughput, workflow reliability, and export clean CSV operational reports.",
  },
];

const SOLUTIONS = [
  {
    icon: Calculator,
    title: "Accounting Firms",
    desc: "Extract line-item invoice data, track tax and vendor totals, and enforce manager approval before ledger entry.",
  },
  {
    icon: Building2,
    title: "Real Estate Companies",
    desc: "Organize lease agreements, inspection reports, and tenant inquiries with document-grounded AI answers.",
  },
  {
    icon: Truck,
    title: "Logistics Companies",
    desc: "Automate bills of lading, freight invoices, and urgent shipment support routing across operations teams.",
  },
  {
    icon: Briefcase,
    title: "Professional Services",
    desc: "Standardize client intake, SOW extraction, and multi-department approval workflows for SMBs and agencies.",
  },
];

const FAQS = [
  {
    q: "How does FlowPro protect our company documents and prevent data leakage?",
    a: "Every company workspace is strictly isolated at the database query and session authorization layer. Files are validated and stored with private Vercel Blob access, AI requests run exclusively on the server, and document text is fenced against prompt injection.",
  },
  {
    q: "Does FlowPro automatically mark extracted invoices as paid or verified?",
    a: "Never. AI extraction is treated as untrusted output until a human Manager, Admin, or Owner explicitly reviews, edits if needed, and approves the invoice record.",
  },
  {
    q: "What file formats are supported for AI document processing?",
    a: "FlowPro supports PDF documents, JPG and PNG images (using Vision OCR), and Microsoft Word (.docx) files up to 10 MB per file.",
  },
  {
    q: "Can we control which team members approve workflows or delete documents?",
    a: "Yes. FlowPro enforces server-side Role-Based Access Control across four roles: Owner, Admin, Manager, and Employee.",
  },
  {
    q: "What happens if an AI or external email provider is not configured yet?",
    a: "FlowPro surfaces clear integration status indicators in Settings and Admin. It never fakes AI results or pretends emails were sent when no external provider is connected.",
  },
];

export function LandingPage() {
  const [demoOpen, setDemoOpen] = React.useState(false);
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);
  const [contactState, setContactState] = React.useState<{
    name: string;
    email: string;
    company: string;
    message: string;
  }>({ name: "", email: "", company: "", message: "" });
  const [contactStatus, setContactStatus] = React.useState<{
    type: "idle" | "loading" | "success" | "error";
    text?: string;
  }>({ type: "idle" });

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setContactStatus({ type: "loading" });
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contactState),
      });
      const json = await res.json();
      if (!res.ok) {
        setContactStatus({ type: "error", text: json.error || "Unable to send inquiry." });
        return;
      }
      setContactStatus({ type: "success", text: json.message });
      setContactState({ name: "", email: "", company: "", message: "" });
    } catch {
      setContactStatus({ type: "error", text: "Network error submitting form." });
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f8fc] text-[#17243b]">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#e8edf4] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <FlowProLogo />
          <nav className="hidden items-center gap-7 text-sm font-medium text-[#40506b] md:flex">
            <a href="#features" className="hover:text-[#3568e8] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#3568e8] transition-colors">
              How It Works
            </a>
            <a href="#solutions" className="hover:text-[#3568e8] transition-colors">
              Solutions
            </a>
            <a href="#pricing" className="hover:text-[#3568e8] transition-colors">
              Pricing
            </a>
            <a href="#faq" className="hover:text-[#3568e8] transition-colors">
              FAQ
            </a>
            <a href="#contact" className="hover:text-[#3568e8] transition-colors">
              Contact
            </a>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/sign-in">
              <Button variant="outline" size="sm">
                Sign In
              </Button>
            </Link>
            <Link href="/sign-up">
              <Button size="sm">
                Start Free Trial
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#f3f7ff] to-[#f6f8fc] pt-14 pb-20 sm:pt-20 sm:pb-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#dbe6ff] bg-[#eef4ff] px-3.5 py-1.5 text-xs font-semibold text-[#2454d7]">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Business Automation
            </div>
            <h1 className="mt-5 font-[family-name:var(--font-heading)] text-4xl font-extrabold leading-[1.12] tracking-[-0.03em] text-[#17243b] sm:text-5xl">
              Automate Your Business with the Power of AI
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#526079] sm:text-lg">
              Streamline workflows, extract data, and boost productivity with your intelligent automation platform.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link href="/sign-up">
                <Button size="lg" className="shadow-[0_10px_25px_rgba(53,104,232,0.28)]">
                  Start Free Trial
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Button
                variant="outline"
                size="lg"
                onClick={() => setDemoOpen(true)}
                className="bg-white"
              >
                <Play className="h-4 w-4 text-[#3568e8]" />
                Watch Demo
              </Button>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-6 border-t border-[#e8edf4] pt-6 text-xs text-[#65738b]">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#3568e8]" />
                <span>Company-isolated PostgreSQL</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#139b70]" />
                <span>Human-approved AI outputs</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#7951ca]" />
                <span>Database-backed workflows</span>
              </div>
            </div>
          </div>

          {/* Interactive Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#dce5f5] bg-white p-3 shadow-[0_24px_60px_rgba(17,28,49,0.12)]">
              <div className="overflow-hidden rounded-xl border border-[#e8edf4] bg-[#f6f8fc]">
                <div className="flex items-center justify-between border-b border-[#e8edf4] bg-[#111c31] px-4 py-3 text-white">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#ef4444]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#10b981]" />
                    <span className="ml-2 text-xs font-semibold text-[#aebbd0]">
                      FlowPro Workspace Preview (Illustration)
                    </span>
                  </div>
                  <span className="rounded-full bg-[#1b2b49] px-2.5 py-0.5 text-[10px] font-semibold text-[#72a7ff]">
                    Enterprise UI
                  </span>
                </div>
                <div className="grid gap-3 p-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#e8edf4] bg-white p-3.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#3568e8]">
                      <FileText className="h-4 w-4" />
                      Invoice Pipeline
                    </div>
                    <p className="mt-2 text-xs text-[#526079]">
                      PDF / Image → Zod-validated line items → Manager review
                    </p>
                    <span className="mt-3 inline-block rounded-full bg-[#fff5e6] px-2 py-0.5 text-[10px] font-bold text-[#b9791c]">
                      Pending Approval
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#e8edf4] bg-white p-3.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#7951ca]">
                      <Mail className="h-4 w-4" />
                      Email Triage
                    </div>
                    <p className="mt-2 text-xs text-[#526079]">
                      Support, Billing & Sales priority tagging + draft reply
                    </p>
                    <span className="mt-3 inline-block rounded-full bg-[#e8f8f1] px-2 py-0.5 text-[10px] font-bold text-[#12845f]">
                      Draft Approved
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#e8edf4] bg-white p-3.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#139b70]">
                      <GitBranch className="h-4 w-4" />
                      Workflow Runs
                    </div>
                    <p className="mt-2 text-xs text-[#526079]">
                      DB-backed steps, retries, audit logs & real-time alerts
                    </p>
                    <span className="mt-3 inline-block rounded-full bg-[#eef4ff] px-2 py-0.5 text-[10px] font-bold text-[#2454d7]">
                      Audit Logged
                    </span>
                  </div>
                </div>
                <div className="border-t border-[#e8edf4] bg-white px-4 py-3 flex items-center justify-between text-xs text-[#758198]">
                  <span>Sample architecture preview — sign in to view your live company metrics</span>
                  <Link href="/sign-up" className="font-semibold text-[#3568e8] hover:underline">
                    Create Workspace →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-white border-y border-[#e8edf4]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[1.4px] text-[#3568e8]">
              Platform Capabilities
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-extrabold tracking-tight text-[#17243b]">
              Everything your operations team needs to automate safely
            </h2>
            <p className="mt-3 text-sm text-[#758198]">
              Built with strict server-side validation, private document storage, and human approval checkpoints.
            </p>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <Card key={f.title} className="p-6 transition-shadow hover:shadow-lg">
                  <div className={`grid h-11 w-11 place-items-center rounded-xl ${f.tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-[family-name:var(--font-heading)] text-base font-bold text-[#17243b]">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#65738b]">{f.desc}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-[#f6f8fc]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[1.4px] text-[#3568e8]">
              How It Works
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-extrabold tracking-tight text-[#17243b]">
              From raw document to approved record in four controlled stages
            </h2>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item) => (
              <Card key={item.step} className="p-6 relative">
                <span className="font-[family-name:var(--font-heading)] text-3xl font-extrabold text-[#dbe6ff]">
                  {item.step}
                </span>
                <h3 className="mt-3 text-base font-bold text-[#17243b]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#65738b]">{item.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Business Solutions */}
      <section id="solutions" className="py-20 bg-[#111c31] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[1.4px] text-[#72a7ff]">
                Business Solutions
              </p>
              <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-extrabold tracking-tight">
                Purpose-built for administrative-heavy industries
              </h2>
            </div>
            <Link href="/sign-up">
              <Button className="bg-[#3568e8] hover:bg-[#2454d7]">
                Launch Your Workspace
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {SOLUTIONS.map((sol) => {
              const Icon = sol.icon;
              return (
                <div
                  key={sol.title}
                  className="rounded-2xl border border-[#27354d] bg-[#17243e] p-6"
                >
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#24375c] text-[#72a7ff]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">{sol.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#aebbd0]">{sol.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 bg-white border-b border-[#e8edf4]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[1.4px] text-[#3568e8]">
              Transparent Pricing
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-extrabold tracking-tight text-[#17243b]">
              Plans that scale with your automation volume
            </h2>
            <p className="mt-3 text-sm text-[#758198]">
              Start free with full company isolation. Upgrade only when your monthly usage grows.
            </p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {Object.values(SUBSCRIPTION_PLANS).map((plan) => {
              const featured = plan.id === "professional";
              return (
                <Card
                  key={plan.id}
                  className={`flex flex-col p-6 ${
                    featured ? "border-[#3568e8] ring-2 ring-[#3568e8]/20" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-extrabold text-[#17243b]">{plan.name}</h3>
                    {featured ? (
                      <span className="rounded-full bg-[#eef4ff] px-2.5 py-0.5 text-[11px] font-bold text-[#2454d7]">
                        Most Popular
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="font-[family-name:var(--font-heading)] text-3xl font-extrabold text-[#17243b]">
                      {plan.monthlyPriceUsd === null ? "Custom" : `$${plan.monthlyPriceUsd}`}
                    </span>
                    {plan.monthlyPriceUsd !== null ? (
                      <span className="text-xs text-[#758198]">/month</span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#65738b]">{plan.tagline}</p>
                  <ul className="mt-6 flex-1 space-y-2.5 text-xs text-[#40506b]">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#139b70]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  <Link href="/sign-up" className="mt-6 block">
                    <Button
                      variant={featured ? "default" : "outline"}
                      className="w-full"
                    >
                      {plan.monthlyPriceUsd === null ? "Contact Sales" : "Get Started"}
                    </Button>
                  </Link>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20 bg-[#f6f8fc]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-[1.4px] text-[#3568e8]">FAQ</p>
            <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-extrabold tracking-tight text-[#17243b]">
              Frequently Asked Questions
            </h2>
          </div>
          <div className="mt-10 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <Card key={item.q} className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-6 py-4 text-left font-semibold text-sm text-[#17243b] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#758198] transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <div className="border-t border-[#e8edf4] px-6 py-4 text-sm leading-relaxed text-[#526079]">
                      {item.a}
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-20 bg-white border-t border-[#e8edf4]">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-[1.4px] text-[#3568e8]">
              Contact Us
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-extrabold tracking-tight text-[#17243b]">
              Ready to automate your operations?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#65738b]">
              Have questions about enterprise deployment, custom workflows, or security compliance? Reach out to our engineering team.
            </p>
            <div className="mt-6 space-y-3 text-sm text-[#40506b]">
              <div className="flex items-center gap-2.5">
                <Layers className="h-4 w-4 text-[#3568e8]" />
                <span>Next.js + Neon PostgreSQL + Vercel Blob + OpenAI</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[#139b70]" />
                <span>SOC-aligned audit logs & company RBAC</span>
              </div>
            </div>
          </div>

          <Card className="p-6 lg:col-span-7">
            <form onSubmit={handleContactSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#34435e]">
                    Full Name
                  </label>
                  <Input
                    required
                    value={contactState.name}
                    onChange={(e) =>
                      setContactState((s) => ({ ...s, name: e.target.value }))
                    }
                    placeholder="Ahmed Khan"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#34435e]">
                    Work Email
                  </label>
                  <Input
                    required
                    type="email"
                    value={contactState.email}
                    onChange={(e) =>
                      setContactState((s) => ({ ...s, email: e.target.value }))
                    }
                    placeholder="ahmed@company.com"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#34435e]">
                  Company Name
                </label>
                <Input
                  value={contactState.company}
                  onChange={(e) =>
                    setContactState((s) => ({ ...s, company: e.target.value }))
                  }
                  placeholder="Acme Operations Ltd"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#34435e]">
                  How can FlowPro help?
                </label>
                <Textarea
                  required
                  value={contactState.message}
                  onChange={(e) =>
                    setContactState((s) => ({ ...s, message: e.target.value }))
                  }
                  placeholder="Tell us about your monthly invoice volume, email triage needs, or team workflows..."
                />
              </div>
              {contactStatus.type !== "idle" && contactStatus.text ? (
                <div
                  className={`rounded-lg px-3.5 py-2.5 text-xs font-medium ${
                    contactStatus.type === "error"
                      ? "bg-[#fef2f2] text-[#dc2626]"
                      : "bg-[#e8f8f1] text-[#12845f]"
                  }`}
                >
                  {contactStatus.text}
                </div>
              ) : null}
              <Button type="submit" disabled={contactStatus.type === "loading"}>
                {contactStatus.type === "loading" ? "Sending..." : "Send Message"}
              </Button>
            </form>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#111c31] py-12 text-[#aebbd0]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-4 sm:px-6 md:flex-row lg:px-8">
          <div>
            <FlowProLogo dark />
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-[#8fa0bd]">
              FlowPro — AI Business Process Automation Platform. Built for real teams with strict data isolation and human oversight.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 text-xs sm:grid-cols-3">
            <div>
              <p className="font-bold uppercase tracking-wider text-white">Product</p>
              <ul className="mt-3 space-y-2">
                <li><a href="#features" className="hover:text-white">Features</a></li>
                <li><a href="#how-it-works" className="hover:text-white">How It Works</a></li>
                <li><a href="#pricing" className="hover:text-white">Pricing</a></li>
              </ul>
            </div>
            <div>
              <p className="font-bold uppercase tracking-wider text-white">Workspace</p>
              <ul className="mt-3 space-y-2">
                <li><Link href="/sign-in" className="hover:text-white">Sign In</Link></li>
                <li><Link href="/sign-up" className="hover:text-white">Start Free Trial</Link></li>
                <li><Link href="/dashboard" className="hover:text-white">Dashboard</Link></li>
              </ul>
            </div>
            <div>
              <p className="font-bold uppercase tracking-wider text-white">Security</p>
              <ul className="mt-3 space-y-2">
                <li><a href="#faq" className="hover:text-white">Data Isolation</a></li>
                <li><a href="#contact" className="hover:text-white">Contact Team</a></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-7xl border-t border-[#27354d] px-4 pt-6 text-xs text-[#71809b] sm:px-6 lg:px-8">
          © {new Date().getFullYear()} FlowPro. Automate. Optimize. Grow.
        </div>
      </footer>

      {/* Watch Demo Modal */}
      <Modal
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        title="FlowPro Platform Walkthrough"
        description="See how FlowPro connects private document storage, OpenAI extraction, human approvals, and database-backed workflows."
      >
        <div className="space-y-4 text-sm text-[#40506b]">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#e8edf4] bg-[#f6f8fc] p-4">
              <p className="font-bold text-[#17243b]">1. AI Document & Invoice Pipeline</p>
              <p className="mt-1 text-xs leading-relaxed text-[#65738b]">
                PDF, JPG, PNG, and DOCX files are validated, stored in private Vercel Blob, parsed, and extracted via OpenAI into Zod-validated invoice tables.
              </p>
            </div>
            <div className="rounded-xl border border-[#e8edf4] bg-[#f6f8fc] p-4">
              <p className="font-bold text-[#17243b]">2. Email Classification & Approval</p>
              <p className="mt-1 text-xs leading-relaxed text-[#65738b]">
                Messages are categorized into Support, Sales, Billing, or Complaints with priority labels and draft replies requiring human sign-off.
              </p>
            </div>
            <div className="rounded-xl border border-[#e8edf4] bg-[#f6f8fc] p-4">
              <p className="font-bold text-[#17243b]">3. Grounded AI Support Assistant</p>
              <p className="mt-1 text-xs leading-relaxed text-[#65738b]">
                Answers customer questions strictly from your company&apos;s own knowledge notes and documents, flagging uncertain queries for human handoff.
              </p>
            </div>
            <div className="rounded-xl border border-[#e8edf4] bg-[#f6f8fc] p-4">
              <p className="font-bold text-[#17243b]">4. Visual Workflows & Audit Trail</p>
              <p className="mt-1 text-xs leading-relaxed text-[#65738b]">
                Build step-by-step workflows with approval pauses, retry failed runs, and inspect company-wide audit logs and CSV analytics exports.
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDemoOpen(false)}>
              Close
            </Button>
            <Link href="/sign-up">
              <Button>
                Create Free Workspace
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </Modal>
    </div>
  );
}
