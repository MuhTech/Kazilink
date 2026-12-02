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
