# FlowPro — AI Business Process Automation Platform

**Automate. Optimize. Grow.**

FlowPro is a multi-tenant SaaS application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Neon PostgreSQL**, **Drizzle ORM**, **Better Auth**, **OpenAI API**, and **Vercel Blob**.

---

## Core Architecture & Features

- **Public Marketing Landing Page (`/`)**: Hero, interactive demo walkthrough modal, features, how it works, industry solutions, transparent pricing, FAQ, and contact form (`/api/contact`).
- **Authentication & Multi-Tenant RBAC (`/sign-up`, `/sign-in`, `/forgot-password`, `/reset-password`, `/verify-email`)**:
  - Better Auth email/password authentication with HTTP-only session cookies, password hashing, email verification, and password reset.
  - Automatic company provisioning on sign-up (`companies`, `company_members`, `subscriptions`, starter workflows).
  - Server-side Role-Based Access Control (`owner`, `admin`, `manager`, `employee`) and strict `company_id` isolation across every query and mutation.
- **AI Document & Invoice Processing (`/dashboard/documents`)**:
  - Validates PDF, JPG, PNG, and DOCX uploads (max 10 MB) and stores files privately in **Vercel Blob**.
  - Extracts text via `unpdf` (PDF) and `mammoth` (DOCX), or passes JPG/PNG images to OpenAI Vision.
  - Validates AI output with strict Zod schemas, neutralizes prompt-injection tags, saves structured records into `ai_results`, `invoices`, and `invoice_line_items`, and **never** marks AI-extracted invoices as verified or paid without explicit human review.
- **AI Email Classification (`/dashboard/inbox`)**:
  - Categorizes messages into Support, Sales, Billing, Complaints, General Inquiries, or Other with priority labels, AI summaries, department routing, and human-approved reply drafts.
  - Includes a clearly badged **Demo Data** loader and modular email provider architecture (`RESEND_API_KEY`).
- **AI Customer Support Assistant (`/dashboard/assistant`)**:
  - Persistent conversation history (`conversations`, `messages`) grounded strictly in the company's own uploaded documents and knowledge notes, with automatic human handoff flagging.
- **Visual Workflow Automation Engine (`/dashboard/workflows`)**:
  - Visual step-by-step workflow builder, active/paused toggles, DB-backed `workflow_runs` and `background_jobs`, human approval checkpoints, retry handling, and Vercel Cron support (`/api/jobs/process`).
- **Reports & Analytics (`/dashboard/reports`)**:
  - Live metrics calculated from PostgreSQL records, Recharts visualizations, date range filtering, explicitly labeled time-saved estimates, and CSV export.
- **Team Management, Subscription & Usage, Account Settings, Admin Console**:
  - Member invitations & role management (`/dashboard/team`), monthly quota tracking & modular plan upgrade requests (`/dashboard/subscription`), company settings & retention policy (`/dashboard/settings`), and Owner/Admin governance console (`/dashboard/admin`).

---

## Project Structure

```
app/
  (marketing)/page.tsx        # Public landing page
  (auth)/                     # Sign-in, sign-up, forgot/reset password, verify-email
  dashboard/                  # Protected workspace & 10 authenticated modules
  api/                        # Server-side Route Handlers (Auth, Documents, Invoices, Inbox, Assistant, Workflows, Jobs, Reports, Team, Subscription, Settings, Admin)
components/                   # Reusable UI primitives & feature client components
lib/
  ai/openai.ts                # Server-only OpenAI SDK integrations
  auth/                       # Better Auth server, client, and session/RBAC helpers
  billing/plans.ts            # Subscription tiers & usage counters
  company/bootstrap.ts        # Atomic workspace provisioning
  db/                         # Neon PostgreSQL connection & Drizzle schema (22 tables)
  documents/                  # PDF/DOCX/Image parsing & AI extraction pipeline
  email/provider.ts           # Modular Resend email delivery integration
  permissions/rbac.ts         # Server-side role & permission assertions
  security/                   # Audit logs, prompt sanitization, rate limiting
  storage/blob.ts             # Private Vercel Blob upload/fetch/delete
  validation/schemas.ts       # Zod schemas for API & AI output validation
  workflows/engine.ts         # DB-backed workflow & background job processor
drizzle/                      # Generated SQL migrations via Drizzle Kit
tests/                        # Vitest unit tests
```

---

## Environment Variables

Copy `.env.example` to `.env.local` and configure:

```env
DATABASE_URL=postgresql://user:password@ep-example.us-east-2.aws.neon.tech/neondb?sslmode=require
BETTER_AUTH_SECRET=replace-with-32-plus-char-random-secret
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
OPENAI_API_KEY=sk-replace-with-your-openai-api-key
OPENAI_MODEL=gpt-4o-mini
BLOB_READ_WRITE_TOKEN=vercel_blob_rw_replace_with_token
RESEND_API_KEY=
EMAIL_FROM=FlowPro <no-reply@example.com>
CRON_SECRET=replace-with-random-cron-secret
```

Never place secret keys (`OPENAI_API_KEY`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BLOB_READ_WRITE_TOKEN`, `RESEND_API_KEY`, `CRON_SECRET`) in `NEXT_PUBLIC_` variables.

---

## Database Setup (Neon PostgreSQL + Drizzle Kit)

1. Provision a **Neon PostgreSQL** database via the **Vercel Marketplace** (do not use legacy Vercel Postgres).
2. Set `DATABASE_URL` in `.env.local`.
3. Apply the generated Drizzle migrations in `drizzle/`:
   ```bash
   npm run db:migrate
   ```
   *(If you modify `lib/db/schema.ts`, generate a new migration first with `npm run db:generate`.)*

---

## Local Development

```bash
npm install
cp .env.example .env.local
# Fill in DATABASE_URL, BETTER_AUTH_SECRET, OPENAI_API_KEY, BLOB_READ_WRITE_TOKEN
npm run db:migrate
npm run dev
```

Open `http://localhost:3000`.

### Running Tests & Checks

```bash
npm run typecheck
npm test
npm run lint
npm run build
```

---

## Vercel Deployment Instructions

1. Push this repository to **GitHub**.
2. Import the repository into **Vercel**.
3. In the Vercel project dashboard:
   - Connect **Neon PostgreSQL** from **Vercel Marketplace → Storage** (sets `DATABASE_URL`).
   - Connect **Vercel Blob** under **Storage → Blob** (sets `BLOB_READ_WRITE_TOKEN`; configure private store access).
   - Add **Environment Variables** for Development, Preview, and Production:
     - `BETTER_AUTH_SECRET` (unique strong secret per environment)
     - `BETTER_AUTH_URL` (e.g. `https://your-domain.vercel.app`)
     - `NEXT_PUBLIC_APP_URL` (same public URL)
     - `OPENAI_API_KEY`
     - `OPENAI_MODEL` (`gpt-4o-mini` or `gpt-4o`)
     - `CRON_SECRET` (used by `vercel.json` cron `/api/jobs/process`)
     - Optional: `RESEND_API_KEY` and `EMAIL_FROM` for verification/reset/reply emails.
4. Run `npm run db:migrate` against your target Neon database before serving production traffic (never run destructive schema drops without backups).
5. Deploy! Vercel will build Next.js and register the `/api/jobs/process` Cron schedule from `vercel.json`.
