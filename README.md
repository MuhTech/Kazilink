# KaziLink Tanzania

**A bilingual employment and career platform for Tanzania.**

KaziLink connects job seekers and employers through job discovery, candidate profiles, applications, and AI-assisted career tools. The product is designed for English and Kiswahili users, with a Tanzania-first launch strategy.

> **Project status:** Active development. This is the canonical KaziLink codebase. Features that depend on Supabase migrations or production credentials are not considered production-ready until deployed and verified against the target project.

## Product scope

### Implemented foundations
- English and Kiswahili interface workflows.
- Job discovery and job-seeker experience.
- Candidate profile persistence for skills, experience, education, certificates, and portfolio links.
- Private candidate CV upload/storage foundation.
- AI-assisted resume parsing and skill extraction.
- Employer applicant workflows and role-aware applicant access.
- Supabase-backed authentication, database, and storage integration.
- Automated CI checks.

### Planned or requiring production verification
- Complete employer onboarding and job-management lifecycle.
- Production-grade job ingestion and external ATS/RSS integrations.
- End-to-end application tracking and notifications.
- AI recommendations and candidate/job matching quality evaluation.
- Fraud, duplicate-job, and employer verification workflows.
- Production monitoring, backups, and operational support.

See [docs/](docs/) for architecture, security, API, incident response, disaster recovery, AI endpoint security, and deployment guidance.

## Technology

- React 19, TypeScript, Vite
- TanStack Start, TanStack Router, TanStack Query
- Tailwind CSS and Radix UI
- Supabase Auth, PostgreSQL, Row Level Security, and Storage
- Google Gemini integration for server-side AI features
- npm with the committed `package-lock.json`

## Requirements

- Node.js compatible with the dependencies in `package.json`
- npm
- A Supabase project for authenticated, persisted, and storage-backed features
- A Google Gemini API key for AI features

## Local development

```bash
git clone https://github.com/MuhTech/Kazilink.git
cd Kazilink
npm ci
cp .env.example .env
npm run dev
```

The development server uses `http://localhost:3000`.

## Environment variables

Configure the variables required by the features you intend to run:

| Variable | Purpose |
|---|---|
| `SUPABASE_PROJECT_ID` | Supabase project reference |
| `SUPABASE_URL` | Server-side Supabase URL |
| `SUPABASE_PUBLISHABLE_KEY` | Public/publishable Supabase key |
| `VITE_SUPABASE_PROJECT_ID` | Client-side project reference |
| `VITE_SUPABASE_URL` | Client-side Supabase URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Client-side publishable key |
| `SUPABASE_SECRET_KEY` | Server-only Supabase secret key |
| `SUPABASE_SERVICE_ROLE_KEY` | Legacy server-only service-role key, if required |
| `GEMINI_API_KEY` | Server-side Google Gemini API key |

**Security:** Never put `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or `GEMINI_API_KEY` in a `VITE_` variable, browser bundle, committed file, or public issue. Use deployment-provider secrets for production.

## Available scripts

```bash
npm run dev       # Start local development
npm run build     # Create a production build
npm run preview   # Preview the production build
npm run lint      # Run ESLint
npm run format    # Format source files with Prettier
npm run test      # Run Vitest tests
```

## Supabase migrations

Migration files live in `supabase/migrations/`. Review and apply them to the intended Supabase project in timestamp order.

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

Before applying migrations to production:
1. Confirm the linked project reference.
2. Review the SQL changes and take a database backup.
3. Apply migrations in timestamp order.
4. Verify Row Level Security policies and private storage access.
5. Test candidate and employer access using separate accounts.

The `candidate-resumes` storage bucket must remain private. Employers should only receive access to a candidate's CV when authorized by the application workflow and database policies.

Detailed instructions: [Setup & Deployment](docs/SETUP_AND_DEPLOYMENT.md).

## Repository conventions

- `main` is the protected, stable integration branch.
- Use short-lived branches such as `feature/<scope>`, `fix/<scope>`, and `docs/<scope>`.
- Open pull requests for review; do not commit experimental work directly to `main`.
- Keep secrets out of Git. Commit only sanitized examples in `.env.example`.
- Update relevant documentation and tests with every meaningful feature change.

## Key documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Setup and deployment](docs/SETUP_AND_DEPLOYMENT.md)
- [Security architecture](docs/SECURITY_ARCHITECTURE.md)
- [AI endpoint security](docs/AI_ENDPOINT_SECURITY.md)
- [API documentation](docs/API.md)
- [Incident response](docs/INCIDENT_RESPONSE.md)
- [Disaster recovery](docs/DISASTER_RECOVERY.md)

## Ownership

Maintained by [MuhTech](https://github.com/MuhTech).
