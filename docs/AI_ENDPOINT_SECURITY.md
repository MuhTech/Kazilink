# AI endpoint security notes

## Authentication and authorization

Five AI server functions require a valid Supabase access token. The server verifies it with Supabase Auth using `auth.getUser(accessToken)`; user IDs and roles supplied by the browser are never treated as proof of identity. The added database migration also restricts signup role assignment to `job_seeker` or `employer`, preventing client-controlled metadata from creating privileged roles.

- Resume parsing, job recommendations, fraud checks, and duplicate checks require a valid signed-in session.
- Career chat remains available to visitors without an account. Signed-in chat requests are verified; anonymous chat is grouped under a guest rate-limit bucket and must be protected by deployment-edge/WAF limits before public launch.
- Career chat history is rejected if it belongs to another signed-in account. The public welcome message is allowed as context when a user signs in.
- Candidate ranking requires an `employer`, `recruiter`, `admin`, or `super_admin` role.
- The requested job is fetched with the caller's verified Supabase session, so the database's Row Level Security and company-management policies must permit access.
- Applicant applications, profiles, and skills are loaded server-side only after job access is confirmed. Candidate details sent by the browser are no longer accepted as ranking input. Names and phone numbers are not sent to Gemini for candidate scoring.
- The server needs `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and the existing server-only `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`) for the protected applicant/profile lookup.
- Apply `20261202130000_harden_signup_role_assignment.sql` to the Supabase project before deploying this branch. Review existing `admin`, `super_admin`, `moderator`, `recruiter`, and `support` role assignments separately; the migration does not revoke previously assigned roles.

## Input and cost limits

- Resume text is limited to 12,000 characters.
- Career chat accepts at most 10 history messages, each at most 3,000 characters, and a current message up to 4,000 characters.
- Job and candidate lists are limited to 20 records.
- Each JSON record is limited to approximately 12 KB when serialized.
- Authenticated AI functions have a process-local limit of 20 requests per user per minute. Anonymous career chat shares a process-local guest bucket.

## Remaining production controls

The in-process request counter is only a burst guard. It is not a distributed rate limiter: serverless instances can scale independently and counters reset on cold starts. Before public launch, configure rate limiting at the deployment edge/WAF or use a shared Redis/database-backed limiter. Monitor Gemini usage with provider-side quotas and alerts.

AI candidate scores are decision-support signals, not a substitute for human review. Employers should assess applicants using consistent, job-related criteria and must not use protected or irrelevant personal characteristics to make hiring decisions.
