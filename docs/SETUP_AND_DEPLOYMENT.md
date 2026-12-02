# KaziLink — Setup & Deployment Guide

## 1. Environment Configuration

Copy `.env.example` to `.env` and configure the values for your Supabase project:

```env
# Supabase project configuration
SUPABASE_PROJECT_ID=your-project-ref
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
VITE_SUPABASE_PROJECT_ID=your-project-ref
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key

# Server-only secret key. Never prefix this with VITE_.
SUPABASE_SECRET_KEY=your-supabase-secret-key
# Alternatively, for older projects only:
# SUPABASE_SERVICE_ROLE_KEY=your-legacy-service-role-jwt

# Server-side Google Gemini API key
GEMINI_API_KEY=your-gemini-api-key
```

The `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`) must only be configured in the server environment. Never expose it in browser code or a `VITE_` variable.

## 2. Database Migrations

Review the SQL migrations in `supabase/migrations/` and apply them to the intended Supabase project in timestamp order. You can use the Supabase CLI:

```bash
npx supabase db push
```

Do not apply migrations to a production database until you have reviewed the target project and taken a backup.

### Recent KaziLink migrations

These migrations add the candidate and employer workflows. They must be applied in timestamp order, and only once:

| Migration | Purpose |
| --- | --- |
| `20261202130000_harden_signup_role_assignment.sql` | Prevents signup metadata from assigning privileged platform roles. |
| `20261202150000_persist_candidate_profile_details.sql` | Adds persistent skills, experience, education, certificates, and portfolio links to candidate profiles. |
| `20261202160000_private_candidate_resume_storage.sql` | Creates the private `candidate-resumes` bucket with owner-only object access. |
| `20261202170000_secure_employer_applicant_access.sql` | Allows employers to see applicants for jobs they manage, controls CV access, and restricts application updates by role. |

Before running `db push`, make sure the CLI is linked to the correct Supabase project:

```bash
npx supabase login
npx supabase link --project-ref your-project-ref
npx supabase db push
```

After deployment, verify in Supabase Storage that `candidate-resumes` exists and is **private**. Do not make this bucket public. Test with two separate accounts: a candidate should access their own CV, and an employer should access it only after that candidate applies to one of the employer's jobs.

The profile and CV features will not work against a Supabase project until their migrations have been applied.

## 3. Local Development

This repository uses npm and the committed `package-lock.json`:

```bash
npm ci
npm run dev
```

The development server listens on `http://localhost:3000`.

## 4. Production Build & Preview

```bash
npm run build
npm run preview
```

The preview server listens on `http://localhost:3000`.
